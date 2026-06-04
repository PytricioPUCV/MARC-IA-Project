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
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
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
ADMIN_EMAILS = os.getenv("ADMIN_EMAILS", "").split(",") if os.getenv("ADMIN_EMAILS") else []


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


async def require_admin(
    current_user: User = Depends(get_current_user),
) -> User:
    """Dependencia que verifica que el usuario sea ADMIN."""
    if current_user.role != "ADMIN":
        raise HTTPException(
            status_code=403,
            detail="Acceso denegado. Se requieren permisos de administrador.",
        )
    return current_user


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
    #    Asignar rol ADMIN si el email esta en ADMIN_EMAILS
    es_admin = email in ADMIN_EMAILS

    try:
        result = await db.execute(select(User).where(User.email == email))
        db_user = result.scalar_one_or_none()

        if db_user:
            # Actualizar campos mutables (nombre/foto pueden cambiar en Google)
            db_user.full_name = user_info.get("name", db_user.full_name)
            db_user.avatar_url = user_info.get("picture", db_user.avatar_url)
            if es_admin:
                db_user.role = "ADMIN"
        else:
            # Primer login — registrar nuevo usuario
            db_user = User(
                email=email,
                full_name=user_info.get("name", ""),
                avatar_url=user_info.get("picture"),
                role="ADMIN" if es_admin else "ESTUDIANTE",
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


# ═══════════════════════════════════════════════
# ADMIN ENDPOINTS (protegidos con require_admin)
# ═══════════════════════════════════════════════

from admin_schemas import DocumentListItem, DocumentDetail, DocumentResponse, DocumentUpdate, ReindexResponse
from admin_service import (
    listar_documentos as svc_listar,
    leer_documento as svc_leer,
    escribir_documento as svc_escribir,
    eliminar_documento as svc_eliminar,
    reindexar_chromadb as svc_reindexar,
)


@app.get(
    "/api/admin/documents",
    response_model=list[DocumentListItem],
    dependencies=[Depends(require_admin)],
)
async def admin_list_documents():
    """Lista todos los documentos Markdown de la base de conocimiento."""
    try:
        docs = svc_listar()
        return docs
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al listar documentos: {str(e)}"
        )


@app.get(
    "/api/admin/documents/{path:path}",
    response_model=DocumentDetail,
    dependencies=[Depends(require_admin)],
)
async def admin_get_document(path: str):
    """Obtiene el contenido de un documento Markdown especifico."""
    try:
        doc = svc_leer(path)
        return doc
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=f"Documento no encontrado: {path}")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al leer documento: {str(e)}"
        )


@app.post(
    "/api/admin/documents",
    response_model=DocumentResponse,
    dependencies=[Depends(require_admin)],
)
async def admin_create_document(file: UploadFile = File(...)):
    """Sube un nuevo documento Markdown."""
    if not file.filename or not file.filename.lower().endswith(".md"):
        raise HTTPException(
            status_code=400,
            detail="Solo se permiten archivos .md"
        )
    try:
        content = (await file.read()).decode("utf-8")
        result = svc_escribir(file.filename, content, solo_crear=True)
        return result
    except FileExistsError:
        raise HTTPException(
            status_code=409,
            detail=f"El documento ya existe: {file.filename}"
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al crear documento: {str(e)}"
        )


@app.put(
    "/api/admin/documents/{path:path}",
    response_model=DocumentResponse,
    dependencies=[Depends(require_admin)],
)
async def admin_update_document(path: str, body: DocumentUpdate):
    """Actualiza el contenido de un documento Markdown existente."""
    try:
        result = svc_escribir(path, body.content, solo_crear=False)
        return result
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=f"Documento no encontrado: {path}")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al actualizar documento: {str(e)}"
        )


@app.delete(
    "/api/admin/documents/{path:path}",
    response_model=DocumentResponse,
    dependencies=[Depends(require_admin)],
)
async def admin_delete_document(path: str):
    """Elimina un documento Markdown de la base de conocimiento."""
    try:
        result = svc_eliminar(path)
        return result
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=f"Documento no encontrado: {path}")
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al eliminar documento: {str(e)}"
        )


@app.post(
    "/api/admin/reindex",
    response_model=ReindexResponse,
    dependencies=[Depends(require_admin)],
)
async def admin_reindex():
    """Re-indexa toda la base de conocimiento en ChromaDB."""
    try:
        result = svc_reindexar()
        return result
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error al re-indexar: {str(e)}"
        )


