"""
main.py — API principal de MARC-IA (FastAPI)
─────────────────────────────────────────────
Endpoints:
  POST /api/auth/google  →  Valida token Google, upsert en BD, retorna JWT
  GET  /api/health       →  Health check
"""

import logging
import os
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

import httpx
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from jose import jwt
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

load_dotenv()

# ── Importar DB y modelos después de load_dotenv ──
from database import get_db, init_db  # noqa: E402
from models import User  # noqa: E402

logger = logging.getLogger("marc-ia")


# ── Lifespan: inicializa tablas al arrancar ──
@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    logger.info("✅ Tablas de BD verificadas/creadas correctamente")
    yield


app = FastAPI(title="MARC-IA API", lifespan=lifespan)

# CORS — allow frontend origins (Vite may use different ports)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5175",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
JWT_SECRET = os.getenv("JWT_SECRET", secrets.token_hex(32))
ALLOWED_DOMAIN = os.getenv("ALLOWED_DOMAIN", "pucv.cl")


# ── Schemas ──────────────────────────────────
class GoogleAuthRequest(BaseModel):
    access_token: str


class PreferencesUpdate(BaseModel):
    reduced_mobility: bool


# ── Auth dependency ──────────────────────────
async def get_current_user(
    authorization: str = Header(..., alias="Authorization"),
    db: AsyncSession = Depends(get_db),
) -> User:
    """
    Extrae y valida el JWT del header Authorization.
    Retorna la instancia User correspondiente o lanza 401/404.
    """
    if not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Token no proporcionado")

    raw_token = authorization.removeprefix("Bearer ").strip()
    try:
        payload = jwt.decode(raw_token, JWT_SECRET, algorithms=["HS256"])
    except Exception:
        raise HTTPException(status_code=401, detail="Token inválido o expirado")

    user_id = payload.get("user_id")
    if not user_id:
        raise HTTPException(status_code=401, detail="Token malformado")

    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Usuario no encontrado")

    return user


# ── Routes ───────────────────────────────────
@app.post("/api/auth/google")
async def google_auth(
    request: GoogleAuthRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Recibe un Google access_token, valida contra Google userinfo,
    verifica dominio institucional, ejecuta upsert en BD,
    y retorna un JWT propio con el user_id interno.
    """

    # 1. Validar token contra Google userinfo API
    async with httpx.AsyncClient() as client:
        response = await client.get(
            "https://www.googleapis.com/oauth2/v3/userinfo",
            headers={"Authorization": f"Bearer {request.access_token}"},
        )

    if response.status_code != 200:
        raise HTTPException(status_code=401, detail="Token de Google inválido")

    user_info = response.json()
    email = user_info.get("email", "")

    # 2. Verificar dominio institucional
    if not email.endswith(f"@{ALLOWED_DOMAIN}"):
        raise HTTPException(
            status_code=403,
            detail=f"Solo se permiten cuentas @{ALLOWED_DOMAIN}",
        )

    # 3. Upsert — buscar o crear usuario en la BD
    try:
        result = await db.execute(select(User).where(User.email == email))
        db_user = result.scalar_one_or_none()

        if db_user:
            # Actualizar campos mutables (nombre/foto pueden cambiar en Google)
            db_user.full_name = user_info.get("name", db_user.full_name)
            db_user.avatar_url = user_info.get("picture", db_user.avatar_url)
        else:
            # Primer login — registrar nuevo usuario
            db_user = User(
                email=email,
                full_name=user_info.get("name", ""),
                avatar_url=user_info.get("picture"),
                role="ESTUDIANTE",
            )
            db.add(db_user)

        await db.commit()
        await db.refresh(db_user)

    except SQLAlchemyError as exc:
        logger.error("Error de BD durante upsert de usuario: %s", exc)
        await db.rollback()
        raise HTTPException(
            status_code=503,
            detail="Servicio de base de datos no disponible. "
                   "Verifica que el contenedor PostgreSQL esté corriendo.",
        )

    # 4. Firmar JWT propio con id interno + rol
    token_data = {
        "sub": email,
        "user_id": str(db_user.id),
        "role": db_user.role,
        "name": db_user.full_name,
        "picture": db_user.avatar_url or "",
        "exp": datetime.now(timezone.utc) + timedelta(hours=24),
    }
    token = jwt.encode(token_data, JWT_SECRET, algorithm="HS256")

    return {
        "token": token,
        "user": {
            "id": str(db_user.id),
            "email": email,
            "name": db_user.full_name,
            "picture": db_user.avatar_url or "",
            "role": db_user.role,
            "reduced_mobility": db_user.reduced_mobility,
        },
    }


# ── User endpoints ───────────────────────────
@app.get("/api/user/me")
async def get_me(current_user: User = Depends(get_current_user)):
    """Retorna el perfil completo del usuario autenticado."""
    return {
        "id": str(current_user.id),
        "email": current_user.email,
        "name": current_user.full_name,
        "picture": current_user.avatar_url or "",
        "role": current_user.role,
        "reduced_mobility": current_user.reduced_mobility,
        "created_at": current_user.created_at.isoformat(),
    }


@app.patch("/api/user/preferences")
async def update_preferences(
    body: PreferencesUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Actualiza la preferencia de movilidad reducida del usuario."""
    try:
        current_user.reduced_mobility = body.reduced_mobility
        await db.commit()
        await db.refresh(current_user)
    except SQLAlchemyError as exc:
        logger.error("Error al actualizar preferencias: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")

    return {
        "message": "Preferencias actualizadas",
        "reduced_mobility": current_user.reduced_mobility,
    }


@app.delete("/api/user/account")
async def delete_account(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Eliminación física (hard delete) del usuario y sus datos en MARC-IA."""
    try:
        await db.delete(current_user)
        await db.commit()
    except SQLAlchemyError as exc:
        logger.error("Error al eliminar cuenta: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")

    return {"message": "Cuenta eliminada permanentemente"}



# ── Chat endpoint ───────────────────────────
class ChatRequest(BaseModel):
    consulta: str = Field(..., min_length=1, max_length=2000)


@app.post("/api/chat")
async def chat_endpoint(
    request: ChatRequest,
    current_user: User = Depends(get_current_user),
):
    """Recibe una consulta y responde usando RAG con ChromaDB + Gemini"""
    try:
        from rag_engine import chat as rag_chat
        resultado = rag_chat(request.consulta)
        return resultado
    except ImportError as e:
        raise HTTPException(
            status_code=503,
            detail=f"Error cargando motor RAG: {e}. Asegurate de tener chromadb instalado."
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error procesando consulta: {str(e)}"
        )


@app.get("/api/health")
async def health():
    return {"status": "ok"}

