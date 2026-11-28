"""
main.py — API principal de MARC-IA (FastAPI)
─────────────────────────────────────────────
Endpoints:
  POST /api/auth/google  →  Valida token Google, upsert en BD, retorna JWT
  GET  /api/health       →  Health check
  POST /api/chat         →  Chat RAG con logging
  POST /api/feedback     →  Feedback de usuarios
  GET  /api/admin/analytics/*  →  Métricas y analíticas
"""

import json
import logging
import os
import re
import secrets
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

import httpx
from dotenv import find_dotenv, load_dotenv
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from jose import jwt
from pydantic import BaseModel, Field
from sqlalchemy import desc, func as sa_func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

import concurrent.futures

# Executor dedicado de un solo hilo para evitar crashes de SQLite en ChromaDB
rag_executor = concurrent.futures.ThreadPoolExecutor(max_workers=1)

# Cargar variables en orden de prioridad: ENV_MODE -> .env.local -> .env
env_mode = os.getenv("ENV_MODE")
if env_mode:
    path = find_dotenv(f".env.{env_mode}")
    if path:
        load_dotenv(path)
path_local = find_dotenv(".env.local")
if path_local:
    load_dotenv(path_local)
path_default = find_dotenv(".env")
if path_default:
    load_dotenv(path_default)

# ── Importar DB y modelos después de load_dotenv ──
from database import get_db, init_db  # noqa: E402
from account_service import eliminar_cuenta  # noqa: E402
from models import User, ChatLog, Feedback, ChatSession, Message, Suggestion, QuotationRequest, InstitutionNotification, UserNotificationStatus, PrivacyRequest  # noqa: E402
from suggestion_schemas import SuggestionCreate, SuggestionResponse, SuggestionUpdateStatus
from quotation_schemas import EstadoCotizacion, QuotationCreateRequest
from privacy_schemas import EstadoSolicitud, PrivacyRequestCreate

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
        "http://127.0.0.1:5173",
        "http://127.0.0.1:5174",
        "http://127.0.0.1:5175",
        "https://posted-epic-likely-concerns.trycloudflare.com",
        "https://vm43c9w7-5173.brs.devtunnels.ms",
        "https://f8sjrhlz-5173.brs.devtunnels.ms",
    ],
    # Permite devtunnels, trycloudflare, ngrok-free y ngrok.io (tanto http como https)
    allow_origin_regex=r"^https?://.*\.(brs\.devtunnels\.ms|trycloudflare\.com|ngrok-free\.app|ngrok\.io)$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["*"],
)

GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
JWT_SECRET = os.getenv("JWT_SECRET", secrets.token_hex(32))
ALLOWED_DOMAINS = [d.strip() for d in os.getenv("ALLOWED_DOMAIN", "pucv.cl,mail.pucv.cl").split(",")]
ADMIN_EMAILS = [e.strip() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()]
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

# ── Flow SDK / Config ──
FLOW_API_KEY = os.getenv("FLOW_API_KEY", "")
FLOW_SECRET_KEY = os.getenv("FLOW_SECRET_KEY", "")
if FLOW_API_KEY and FLOW_SECRET_KEY:
    logger.info("✅ Flow.cl configurado correctamente")
else:
    logger.warning("⚠️ Credenciales de Flow no configuradas — cotizaciones deshabilitadas")

# ── Servir archivos estáticos (imágenes de edificios, etc.) ──
_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_PUBLIC_ASSETS_DIR = os.path.join(_PROJECT_ROOT, "public_assets")
if os.path.isdir(_PUBLIC_ASSETS_DIR):
    app.mount("/assets", StaticFiles(directory=_PUBLIC_ASSETS_DIR), name="public_assets")


# ═══════════════════════════════════════════════
# BUILDING IMAGE DETECTION
# ═══════════════════════════════════════════════

BUILDING_IMAGE_RULES: dict[str, dict] = {
    "IBC": {
        "patterns": [
            r"\bibc\b",
            r"\bisabel\s+brown\b",
            r"\bbrown\s+caces\b",
        ],
        "image_path": "/assets/building-images/ibc.jpg",
        "image_alt": "Fachada de la sede Isabel Brown Caces",
    },
    # Añadir más edificios aquí:
    # "FIN": {
    #     "patterns": [r"\bfin\b", r"\bfacultad\s+de\s+ingenier"],
    #     "image_path": "/assets/building-images/fin.jpg",
    #     "image_alt": "Fachada de la Facultad de Ingeniería",
    # },
}

# Pre-compilar todas las regex para rendimiento
_COMPILED_RULES: list[tuple[str, re.Pattern, dict]] = []
for _bld_key, _bld_info in BUILDING_IMAGE_RULES.items():
    for _pat in _bld_info["patterns"]:
        _COMPILED_RULES.append((
            _bld_key,
            re.compile(_pat, re.IGNORECASE),
            _bld_info,
        ))


def detect_building(text: str) -> dict | None:
    """Detecta si el texto menciona un edificio conocido.

    Retorna un dict con {building, image_url, image_alt} o None.
    """
    for bld_key, pattern, info in _COMPILED_RULES:
        if pattern.search(text):
            return {
                "building": bld_key,
                "image_url": info["image_path"],
                "image_alt": info["image_alt"],
            }
    return None


# ── Schemas ──────────────────────────────────
class GoogleAuthRequest(BaseModel):
    access_token: str


class PreferencesUpdate(BaseModel):
    reduced_mobility: bool


class FeedbackRequest(BaseModel):
    question: str = Field(..., min_length=1, max_length=5000)
    answer: str = Field(..., min_length=1, max_length=10000)
    feedback_type: str = Field(..., pattern="^(positive|negative)$")
    rating: int = Field(..., ge=1, le=7)
    comment: str | None = Field(None, max_length=2000)
    session_id: uuid.UUID | None = None
    message_id: uuid.UUID | None = None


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
    if not any(email.endswith(f"@{d}") for d in ALLOWED_DOMAINS):
        raise HTTPException(
            status_code=403,
            detail=f"Solo se permiten cuentas institucionales ({', '.join(ALLOWED_DOMAINS)})",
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
    """Elimina la cuenta y los datos asociados a su correo (ver account_service)."""
    try:
        await eliminar_cuenta(db, current_user)
        await db.commit()
    except SQLAlchemyError as exc:
        logger.error("Error al eliminar cuenta: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")

    return {"message": "Cuenta eliminada permanentemente"}


# ── Session & Chat Schemas ──────────────────
class ChatSessionResponse(BaseModel):
    id: uuid.UUID
    title: str
    created_at: datetime
    updated_at: datetime

class MessageResponse(BaseModel):
    id: uuid.UUID
    role: str
    content: str
    created_at: datetime

class ChatRequest(BaseModel):
    consulta: str = Field(..., min_length=1, max_length=2000)
    session_id: uuid.UUID | None = None

# ── Session endpoints ───────────────────────
@app.get("/api/sessions", response_model=list[ChatSessionResponse])
async def list_sessions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Lista las sesiones de chat del usuario."""
    try:
        result = await db.execute(
            select(ChatSession)
            .where(ChatSession.user_id == current_user.id)
            .order_by(desc(ChatSession.updated_at))
        )
        return result.scalars().all()
    except SQLAlchemyError as exc:
        logger.error("Error al listar sesiones: %s", exc)
        raise HTTPException(status_code=503, detail="Error de base de datos")

@app.post("/api/sessions", response_model=ChatSessionResponse)
async def create_session(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Crea una nueva sesión vacía."""
    try:
        session = ChatSession(
            user_id=current_user.id,
            title="Nueva conversación",
        )
        db.add(session)
        await db.commit()
        await db.refresh(session)
        return session
    except SQLAlchemyError as exc:
        logger.error("Error al crear sesión: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")

@app.get("/api/sessions/{session_id}/messages", response_model=list[MessageResponse])
async def list_messages(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Obtiene los mensajes de una sesión específica."""
    try:
        # Validar que la sesión sea del usuario
        result = await db.execute(
            select(ChatSession).where(
                ChatSession.id == session_id,
                ChatSession.user_id == current_user.id,
            )
        )
        session = result.scalar_one_or_none()
        if not session:
            raise HTTPException(status_code=404, detail="Sesión no encontrada")

        msgs_result = await db.execute(
            select(Message)
            .where(Message.session_id == session_id)
            .order_by(Message.created_at)
        )
        return msgs_result.scalars().all()
    except SQLAlchemyError as exc:
        logger.error("Error al listar mensajes: %s", exc)
        raise HTTPException(status_code=503, detail="Error de base de datos")

@app.delete("/api/sessions/{session_id}")
async def delete_session(
    session_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Elimina una sesión y sus mensajes asociados."""
    try:
        result = await db.execute(
            select(ChatSession).where(
                ChatSession.id == session_id,
                ChatSession.user_id == current_user.id,
            )
        )
        session = result.scalar_one_or_none()
        if not session:
            raise HTTPException(status_code=404, detail="Sesión no encontrada")

        await db.delete(session)
        await db.commit()
        return {"message": "Sesión eliminada"}
    except SQLAlchemyError as exc:
        logger.error("Error al eliminar sesión: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")

# ── Chat endpoint ───────────────────────────
@app.post("/api/chat")
async def chat_endpoint(
    request: ChatRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Recibe una consulta y responde usando RAG con ChromaDB + DeepSeek.
    Registra cada consulta en chat_logs para analíticas."""
    try:
        # 1. Manejo de sesión
        session_id = request.session_id
        if session_id:
            # Validar sesión existente
            result = await db.execute(
                select(ChatSession).where(
                    ChatSession.id == session_id,
                    ChatSession.user_id == current_user.id,
                )
            )
            chat_session = result.scalar_one_or_none()
            if not chat_session:
                raise HTTPException(status_code=404, detail="Sesión no encontrada")
        else:
            # Crear nueva sesión
            titulo = request.consulta[:50] + ("..." if len(request.consulta) > 50 else "")
            chat_session = ChatSession(
                user_id=current_user.id,
                title=titulo,
            )
            db.add(chat_session)
            await db.flush() # Para obtener el ID
            session_id = chat_session.id

        # Guardar mensaje de usuario
        user_msg = Message(
            session_id=session_id,
            user_id=current_user.id,
            role="usuario",
            content=request.consulta,
        )
        db.add(user_msg)
        await db.flush()

        import asyncio
        from rag_engine import chat as rag_chat
        
        loop = asyncio.get_running_loop()
        resultado = await loop.run_in_executor(
            rag_executor,
            lambda: rag_chat(request.consulta, reduced_mobility=current_user.reduced_mobility)
        )

        # Guardar mensaje del bot
        bot_msg = Message(
            session_id=session_id,
            user_id=None,
            role="bot",
            content=resultado.get("respuesta", ""),
        )
        db.add(bot_msg)

        # Actualizar sesión
        chat_session.updated_at = sa_func.now()
        
        # ── Guardar en ChatLog ──
        try:
            docs_json = json.dumps(resultado.get("documentos", []), ensure_ascii=False)
            chat_log = ChatLog(
                user_id=current_user.id,
                user_email=current_user.email,
                question=request.consulta,
                answer=resultado.get("respuesta", ""),
                is_fallback=resultado.get("is_fallback", False),
                fallback_reason=resultado.get("fallback_reason"),
                retrieved_documents=docs_json if resultado.get("documentos") else None,
            )
            db.add(chat_log)
        except Exception as log_err:
            logger.warning("Error al preparar ChatLog: %s", log_err)
            # Ignoramos el error, continuará el commit general

        await db.commit()
        
        # Añadir session_id a la respuesta
        resultado["session_id"] = str(session_id)

        # ── Detectar imagen de edificio ──
        building_match = detect_building(request.consulta)
        if building_match:
            resultado["building_image"] = building_match

        return resultado
    except HTTPException:
        raise
    except ImportError as e:
        raise HTTPException(
            status_code=503,
            detail=f"Error cargando motor RAG: {e}. Asegúrate de tener chromadb instalado."
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error procesando consulta: {str(e)}"
        )

# ═══════════════════════════════════════════════
# SUGGESTIONS ENDPOINTS
# ═══════════════════════════════════════════════

@app.post("/api/suggestions")
async def create_suggestion(
    suggestion_in: SuggestionCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Permite a un usuario autenticado enviar una sugerencia o reporte de avería."""
    new_suggestion = Suggestion(
        user_id=current_user.id,
        user_email=current_user.email,
        title=suggestion_in.title,
        description=suggestion_in.description,
        status="Pendiente"
    )
    db.add(new_suggestion)
    await db.commit()
    await db.refresh(new_suggestion)
    
    return {
        "message": "Sugerencia enviada para validación",
        "suggestion": {
            "id": str(new_suggestion.id),
            "title": new_suggestion.title,
            "description": new_suggestion.description,
            "status": new_suggestion.status,
            "created_at": new_suggestion.created_at
        }
    }


@app.get("/api/admin/suggestions/pending")
async def get_pending_suggestions(
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Devuelve la lista de sugerencias pendientes para los administradores."""
    result = await db.execute(
        select(Suggestion)
        .where(Suggestion.status == "Pendiente")
        .order_by(desc(Suggestion.created_at))
    )
    suggestions = result.scalars().all()
    return suggestions


@app.patch("/api/admin/suggestions/{suggestion_id}/approve")
async def approve_suggestion(
    suggestion_id: uuid.UUID,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Aprueba una sugerencia pendiente y la sincroniza con la base de conocimiento."""
    result = await db.execute(select(Suggestion).where(Suggestion.id == suggestion_id))
    suggestion = result.scalar_one_or_none()
    
    if not suggestion:
        raise HTTPException(status_code=404, detail="Sugerencia no encontrada")
    
    if suggestion.status == "Aprobada":
        return {
            "message": "La sugerencia ya estaba aprobada",
            "suggestion": {
                "id": str(suggestion.id),
                "status": suggestion.status
            }
        }

    if suggestion.status != "Pendiente":
        raise HTTPException(
            status_code=409,
            detail=f"Solo se pueden aprobar sugerencias pendientes (estado actual: {suggestion.status})",
        )

    from admin_service import escribir_documento as svc_escribir, reindexar_chromadb as svc_reindexar

    # 1. Generar Markdown
    now = datetime.now(timezone.utc)
    kb_path = f"99_Reportes_Validados/reporte_validado_{suggestion.id}.md"
    contenido_md = f"""# Reporte validado: {suggestion.title}

Estado del reporte: Aprobado
Tipo de información: Reporte de infraestructura validado por administrador
Fecha de creación del reporte: {suggestion.created_at.strftime('%Y-%m-%d %H:%M') if suggestion.created_at else 'Desconocida'}
Fecha de validación: {now.strftime('%Y-%m-%d %H:%M')}

## Descripción validada

{suggestion.description}

## Instrucción para MARC-IA

Si un usuario consulta por este tema o lugar, informar que actualmente la situación es la descrita según un reporte validado en el sistema.
No inventar fechas de reparación, tiempos estimados ni información no contenida en este reporte.
"""
    
    try:
        # Guardar archivo
        svc_escribir(kb_path, contenido_md, solo_crear=False)
        # Ejecutar reindexación
        reindex_result = svc_reindexar()
    except Exception as e:
        logger.error(f"Error procesando reporte validado: {e}")
        raise HTTPException(status_code=500, detail=f"Error al generar o indexar el documento: {str(e)}")

    # 2. Actualizar BD
    suggestion.status = "Aprobada"
    suggestion.validated_at = sa_func.now()
    suggestion.validated_by = admin_user.email
    suggestion.kb_document_path = kb_path
    suggestion.indexed_at = sa_func.now()
    
    await db.commit()
    
    return {
        "message": "Sugerencia aprobada y sincronizada con la base de conocimiento",
        "suggestion": {
            "id": str(suggestion.id),
            "status": suggestion.status,
            "kb_document_path": suggestion.kb_document_path,
            "indexed_at": now.isoformat()
        }
    }


@app.patch("/api/admin/suggestions/{suggestion_id}/reject")
async def reject_suggestion(
    suggestion_id: uuid.UUID,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db)
):
    """Rechaza una sugerencia pendiente."""
    result = await db.execute(select(Suggestion).where(Suggestion.id == suggestion_id))
    suggestion = result.scalar_one_or_none()
    
    if not suggestion:
        raise HTTPException(status_code=404, detail="Sugerencia no encontrada")
    
    if suggestion.status != "Pendiente":
        return {
            "message": f"La sugerencia ya estaba procesada ({suggestion.status})",
            "suggestion": {
                "id": str(suggestion.id),
                "status": suggestion.status
            }
        }

    suggestion.status = "Rechazada"
    suggestion.validated_at = sa_func.now()
    suggestion.validated_by = admin_user.email
    
    await db.commit()
    
    return {
        "message": "Sugerencia rechazada correctamente",
        "suggestion": {
            "id": str(suggestion.id),
            "status": suggestion.status
        }
    }


# ═══════════════════════════════════════════════
# SOLICITUDES DE PRIVACIDAD
# Nunca se publican en la base de conocimiento ni se envían a la IA.
# ═══════════════════════════════════════════════

# Frenos contra envíos masivos al formulario público.
MAX_SOLICITUDES_POR_DIA = 3        # por cuenta, o por correo sin cuenta
MAX_ANONIMAS_POR_HORA = 30         # en total, sin cuenta


async def get_optional_user(
    authorization: str | None = Header(None, alias="Authorization"),
    db: AsyncSession = Depends(get_db),
) -> User | None:
    """El usuario si hay una sesión válida; None en cualquier otro caso."""
    if not authorization:
        return None
    try:
        return await get_current_user(authorization, db)
    except HTTPException:
        return None


@app.post("/api/privacy-requests")
async def create_privacy_request(
    body: PrivacyRequestCreate,
    current_user: User | None = Depends(get_optional_user),
    db: AsyncSession = Depends(get_db),
):
    """Registra una solicitud de privacidad, con o sin sesión iniciada."""
    recibido = {"message": "Solicitud de privacidad registrada"}
    if body.website:
        return recibido

    email = current_user.email if current_user else body.contact_email
    ahora = datetime.now(timezone.utc)
    cuantas = select(sa_func.count(PrivacyRequest.id))
    del_remitente = (
        [PrivacyRequest.user_id == current_user.id]
        if current_user
        else [PrivacyRequest.user_id.is_(None), PrivacyRequest.contact_email == email]
    )
    limites = [
        (MAX_SOLICITUDES_POR_DIA, [*del_remitente, PrivacyRequest.created_at >= ahora - timedelta(days=1)])
    ]
    if not current_user:
        limites.append((
            MAX_ANONIMAS_POR_HORA,
            [PrivacyRequest.user_id.is_(None), PrivacyRequest.created_at >= ahora - timedelta(hours=1)],
        ))

    try:
        for maximo, condiciones in limites:
            resultado = await db.execute(cuantas.where(*condiciones))
            if (resultado.scalar() or 0) >= maximo:
                raise HTTPException(
                    status_code=429,
                    detail="Se alcanzó el límite de solicitudes. Intenta de nuevo más tarde.",
                )

        db.add(PrivacyRequest(
            user_id=current_user.id if current_user else None,
            contact_email=email,
            verified=current_user is not None,
            request_type=body.request_type,
            description=body.description,
            status="pendiente",
        ))
        await db.commit()
    except SQLAlchemyError as exc:
        logger.error("Error al guardar una solicitud de privacidad: %s", type(exc).__name__)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")

    return recibido


def _solicitud_dict(item: PrivacyRequest) -> dict:
    return {
        "id": str(item.id),
        "contact_email": item.contact_email,
        "verified": item.verified,
        "request_type": item.request_type,
        "description": item.description,
        "status": item.status,
        "created_at": item.created_at.isoformat() if item.created_at else None,
        "resolved_at": item.resolved_at.isoformat() if item.resolved_at else None,
        "resolved_by": item.resolved_by,
    }


@app.get("/api/admin/privacy-requests", dependencies=[Depends(require_admin)])
async def admin_list_privacy_requests(
    status: EstadoSolicitud = Query("pendiente"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Solicitudes de privacidad de un estado, de la más antigua a la más nueva."""
    try:
        total = await db.execute(
            select(sa_func.count(PrivacyRequest.id)).where(PrivacyRequest.status == status)
        )
        items = await db.execute(
            select(PrivacyRequest)
            .where(PrivacyRequest.status == status)
            .order_by(PrivacyRequest.created_at)
            .offset((page - 1) * limit)
            .limit(limit)
        )
        return {
            "total": total.scalar() or 0,
            "page": page,
            "limit": limit,
            "items": [_solicitud_dict(item) for item in items.scalars().all()],
        }
    except SQLAlchemyError as exc:
        logger.error("Error al listar solicitudes de privacidad: %s", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Error de base de datos")


@app.patch("/api/admin/privacy-requests/{request_id}/resolver")
async def admin_resolve_privacy_request(
    request_id: uuid.UUID,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Marca una solicitud como resuelta. No modifica ningún dato por sí solo."""
    try:
        result = await db.execute(select(PrivacyRequest).where(PrivacyRequest.id == request_id))
        item = result.scalar_one_or_none()
        if not item:
            raise HTTPException(status_code=404, detail="Solicitud no encontrada")

        if item.status != "resuelta":
            item.status = "resuelta"
            item.resolved_at = datetime.now(timezone.utc)
            item.resolved_by = admin_user.email
            await db.commit()

        return {"message": "Solicitud resuelta", "status": item.status}
    except SQLAlchemyError as exc:
        logger.error("Error al resolver una solicitud de privacidad: %s", type(exc).__name__)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")


@app.get("/api/health")
async def health():
    return {"status": "ok", "ok": True}


# ═══════════════════════════════════════════════
# FEEDBACK ENDPOINT (autenticado)
# ═══════════════════════════════════════════════

@app.post("/api/feedback")
async def submit_feedback(
    body: FeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Registra feedback detallado del usuario sobre una respuesta del chat."""
    try:
        feedback = Feedback(
            user_id=current_user.id,
            user_email=current_user.email,
            question=body.question,
            answer=body.answer,
            feedback_type=body.feedback_type,
            rating=body.rating,
            comment=body.comment,
            session_id=body.session_id,
            message_id=body.message_id,
        )
        db.add(feedback)
        await db.commit()
        await db.refresh(feedback)

        return {
            "message": "Feedback registrado exitosamente",
            "id": str(feedback.id),
            "feedback_type": feedback.feedback_type,
        }
    except SQLAlchemyError as exc:
        logger.error("Error al guardar feedback: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")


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
        result = svc_escribir(path, body.content, solo_actualizar=True)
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


# ═══════════════════════════════════════════════
# ADMIN ANALYTICS ENDPOINTS
# ═══════════════════════════════════════════════

@app.get(
    "/api/admin/analytics/summary",
    dependencies=[Depends(require_admin)],
)
async def admin_analytics_summary(db: AsyncSession = Depends(get_db)):
    """Retorna métricas agregadas del uso del chat y feedback."""
    try:
        now = datetime.now(timezone.utc)
        today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
        week_start = today_start - timedelta(days=7)

        # Total consultas
        total_q = await db.execute(select(sa_func.count(ChatLog.id)))
        total_queries = total_q.scalar() or 0

        # Consultas hoy
        today_q = await db.execute(
            select(sa_func.count(ChatLog.id)).where(ChatLog.created_at >= today_start)
        )
        queries_today = today_q.scalar() or 0

        # Consultas esta semana
        week_q = await db.execute(
            select(sa_func.count(ChatLog.id)).where(ChatLog.created_at >= week_start)
        )
        queries_week = week_q.scalar() or 0

        # Total fallbacks
        fallback_q = await db.execute(
            select(sa_func.count(ChatLog.id)).where(ChatLog.is_fallback == True)  # noqa: E712
        )
        total_fallbacks = fallback_q.scalar() or 0

        # Fallback rate
        fallback_rate = (total_fallbacks / total_queries * 100) if total_queries > 0 else 0

        # Feedback positivo
        pos_q = await db.execute(
            select(sa_func.count(Feedback.id)).where(Feedback.feedback_type == "positive")
        )
        positive_feedback = pos_q.scalar() or 0

        # Feedback negativo
        neg_q = await db.execute(
            select(sa_func.count(Feedback.id)).where(Feedback.feedback_type == "negative")
        )
        negative_feedback = neg_q.scalar() or 0

        total_feedback = positive_feedback + negative_feedback
        satisfaction_rate = (positive_feedback / total_feedback * 100) if total_feedback > 0 else 0

        # Usuarios únicos
        unique_q = await db.execute(
            select(sa_func.count(sa_func.distinct(ChatLog.user_email)))
        )
        unique_users = unique_q.scalar() or 0

        # Consultas por día (últimos 7 días)
        daily_stats = []
        for i in range(7):
            day_start = today_start - timedelta(days=6 - i)
            day_end = day_start + timedelta(days=1)
            day_q = await db.execute(
                select(sa_func.count(ChatLog.id)).where(
                    ChatLog.created_at >= day_start,
                    ChatLog.created_at < day_end,
                )
            )
            day_fb = await db.execute(
                select(sa_func.count(ChatLog.id)).where(
                    ChatLog.created_at >= day_start,
                    ChatLog.created_at < day_end,
                    ChatLog.is_fallback == True,  # noqa: E712
                )
            )
            daily_stats.append({
                "date": day_start.strftime("%Y-%m-%d"),
                "label": day_start.strftime("%d/%m"),
                "queries": day_q.scalar() or 0,
                "fallbacks": day_fb.scalar() or 0,
            })

        # Top fallback reasons
        reasons_q = await db.execute(
            select(
                ChatLog.fallback_reason,
                sa_func.count(ChatLog.id).label("count"),
            )
            .where(ChatLog.is_fallback == True, ChatLog.fallback_reason.isnot(None))  # noqa: E712
            .group_by(ChatLog.fallback_reason)
            .order_by(desc("count"))
            .limit(5)
        )
        top_reasons = [
            {"reason": r[0], "count": r[1]}
            for r in reasons_q.all()
        ]

        return {
            "total_queries": total_queries,
            "queries_today": queries_today,
            "queries_week": queries_week,
            "total_fallbacks": total_fallbacks,
            "fallback_rate": round(fallback_rate, 1),
            "positive_feedback": positive_feedback,
            "negative_feedback": negative_feedback,
            "total_feedback": total_feedback,
            "satisfaction_rate": round(satisfaction_rate, 1),
            "unique_users": unique_users,
            "daily_stats": daily_stats,
            "top_fallback_reasons": top_reasons,
        }
    except SQLAlchemyError as exc:
        logger.error("Error en analytics summary: %s", exc)
        raise HTTPException(status_code=503, detail="Error de base de datos")


@app.get(
    "/api/admin/analytics/failed-queries",
    dependencies=[Depends(require_admin)],
)
async def admin_failed_queries(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Retorna las consultas fallidas (paginadas)."""
    try:
        offset = (page - 1) * limit

        # Total
        total_q = await db.execute(
            select(sa_func.count(ChatLog.id)).where(ChatLog.is_fallback == True)  # noqa: E712
        )
        total = total_q.scalar() or 0

        # Items
        items_q = await db.execute(
            select(ChatLog)
            .where(ChatLog.is_fallback == True)  # noqa: E712
            .order_by(desc(ChatLog.created_at))
            .offset(offset)
            .limit(limit)
        )
        items = items_q.scalars().all()

        return {
            "total": total,
            "page": page,
            "limit": limit,
            "items": [
                {
                    "id": str(item.id),
                    "question": item.question,
                    "answer": item.answer[:300] + "..." if len(item.answer) > 300 else item.answer,
                    "fallback_reason": item.fallback_reason,
                    "user_email": item.user_email,
                    "retrieved_documents": item.retrieved_documents,
                    "created_at": item.created_at.isoformat() if item.created_at else None,
                }
                for item in items
            ],
        }
    except SQLAlchemyError as exc:
        logger.error("Error en failed queries: %s", exc)
        raise HTTPException(status_code=503, detail="Error de base de datos")


@app.get(
    "/api/admin/analytics/feedback",
    dependencies=[Depends(require_admin)],
)
async def admin_feedback_list(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Retorna los feedbacks de usuarios (paginados)."""
    try:
        offset = (page - 1) * limit

        total_q = await db.execute(select(sa_func.count(Feedback.id)))
        total = total_q.scalar() or 0

        items_q = await db.execute(
            select(Feedback)
            .order_by(desc(Feedback.created_at))
            .offset(offset)
            .limit(limit)
        )
        items = items_q.scalars().all()

        return {
            "total": total,
            "page": page,
            "limit": limit,
            "items": [
                {
                    "id": str(item.id),
                    "question": item.question[:200] + "..." if len(item.question) > 200 else item.question,
                    "answer": item.answer[:200] + "..." if len(item.answer) > 200 else item.answer,
                    "feedback_type": item.feedback_type,
                    "comment": item.comment,
                    "user_email": item.user_email,
                    "created_at": item.created_at.isoformat() if item.created_at else None,
                }
                for item in items
            ],
        }
    except SQLAlchemyError as exc:
        logger.error("Error en feedback list: %s", exc)
        raise HTTPException(status_code=503, detail="Error de base de datos")


@app.get(
    "/api/admin/analytics/chat-logs",
    dependencies=[Depends(require_admin)],
)
async def admin_chat_logs(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
):
    """Retorna el historial de chat (paginado)."""
    try:
        offset = (page - 1) * limit

        total_q = await db.execute(select(sa_func.count(ChatLog.id)))
        total = total_q.scalar() or 0

        items_q = await db.execute(
            select(ChatLog)
            .order_by(desc(ChatLog.created_at))
            .offset(offset)
            .limit(limit)
        )
        items = items_q.scalars().all()

        return {
            "total": total,
            "page": page,
            "limit": limit,
            "items": [
                {
                    "id": str(item.id),
                    "question": item.question[:200] + "..." if len(item.question) > 200 else item.question,
                    "answer": item.answer[:200] + "..." if len(item.answer) > 200 else item.answer,
                    "is_fallback": item.is_fallback,
                    "fallback_reason": item.fallback_reason,
                    "user_email": item.user_email,
                    "created_at": item.created_at.isoformat() if item.created_at else None,
                }
                for item in items
            ],
        }
    except SQLAlchemyError as exc:
        logger.error("Error en chat logs: %s", exc)
        raise HTTPException(status_code=503, detail="Error de base de datos")


# ═══════════════════════════════════════════════
# ═══════════════════════════════════════════════
# COTIZACIÓN ENDPOINTS (Flow.cl)
# ═══════════════════════════════════════════════

from fastapi.responses import RedirectResponse
import flow_api

PLAN_DETAILS = {
    "pequeño": {
        "title": "MARC-IA · Plan Pequeño",
        "description": "Cotización formal para el Plan Pequeño de MARC-IA",
    },
    "mediano": {
        "title": "MARC-IA · Plan Mediano",
        "description": "Cotización formal para el Plan Mediano de MARC-IA",
    },
    "alto": {
        "title": "MARC-IA · Plan Alto",
        "description": "Cotización formal para el Plan Alto de MARC-IA",
    },
}

COTIZACION_AMOUNT = 1000  # $1.000 CLP

@app.post("/api/cotizacion")
async def create_cotizacion(
    body: QuotationCreateRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Crea una solicitud de cotización y genera un link de pago en Flow.cl por $1.000 CLP.
    Retorna checkout_url para redirigir al usuario.
    """
    if not FLOW_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="Servicio de pagos Flow no configurado. Contacta al administrador.",
        )

    plan = PLAN_DETAILS.get(body.plan_name)
    if not plan:
        raise HTTPException(status_code=400, detail=f"Plan no válido: {body.plan_name}")

    # 1. Crear registro en BD
    quotation = QuotationRequest(
        plan_name=body.plan_name,
        contact_name=body.contact_name,
        contact_email=body.contact_email,
        contact_institution=body.contact_institution,
        contact_phone=body.contact_phone,
        amount=COTIZACION_AMOUNT,
        payment_status="pendiente",
        request_status="pendiente",
    )
    db.add(quotation)
    await db.flush()  # Obtener el ID

    # 2. Crear solicitud en Flow.cl
    try:
        # Flow redirecciona mediante POST a nuestra url_return
        # Debemos enviar a nuestro backend que actuará de interceptor
        # y luego hará GET a nuestro frontend
        # Si corremos en devtunnels, debemos asegurarnos de que la URL externa es correcta.
        
        # Ojo: la base_url del backend asume que corre en el mismo host si no configuramos BACKEND_URL
        # Para evitar problemas con DevTunnels en el interceptor, es mejor usar la base de ngrok/devtunnel
        # Por ahora usaremos localhost, pero en producción esto debería ser la URL del backend real.
        backend_url = os.getenv("BACKEND_URL", "http://localhost:8000")
        
        # Sin embargo, como estamos en devtunnels usando proxy en frontend, podemos usar el frontend_url
        # para que la ruta /api llegue al proxy.
        return_url = f"{FRONTEND_URL}/api/cotizacion/return"
        confirmation_url = f"{FRONTEND_URL}/api/cotizacion/webhook"

        flow_response = await flow_api.create_payment(
            order_id=str(quotation.id),
            subject=plan["title"],
            amount=COTIZACION_AMOUNT,
            email=body.contact_email,
            url_return=return_url,
            url_confirmation=confirmation_url
        )

        flow_url = flow_response.get("url")
        flow_token = flow_response.get("token")
        
        if not flow_url or not flow_token:
            raise ValueError(f"Respuesta inválida de Flow: {flow_response}")

        checkout_url = f"{flow_url}?token={flow_token}"

        # 3. Actualizar registro con el token
        quotation.flow_token = flow_token
        await db.commit()
        await db.refresh(quotation)

        return {
            "message": "Solicitud de pago en Flow creada",
            "quotation_id": str(quotation.id),
            "flow_token": flow_token,
            "checkout_url": checkout_url,
        }

    except Exception as e:
        logger.error("Error al crear sesión en Flow: %s", e)
        await db.rollback()
        raise HTTPException(status_code=502, detail=f"Error conectando a Flow: {str(e)}")


@app.post("/api/cotizacion/return")
async def cotizacion_return_interceptor(
    token: str = Form(...),
):
    """
    Interceptor: Flow envía al usuario aquí usando POST.
    Las SPAs (React) no pueden manejar POST en sus rutas, 
    así que interceptamos aquí y redirigimos usando GET al frontend real.
    """
    # Redirigir al frontend con el token en la query
    frontend_result_url = f"{FRONTEND_URL}/cotizacion/resultado?token={token}"
    return RedirectResponse(url=frontend_result_url, status_code=302)


@app.get("/api/cotizacion/status")
async def get_cotizacion_status(
    token: str = Query(...),
    db: AsyncSession = Depends(get_db),
):
    """
    El frontend llama a esto para ver cómo le fue a su token.
    Consultamos a Flow directamente por seguridad (getStatus).
    """
    if not token:
        return {"status": "unknown"}

    # 1. Traer de la BD
    result = await db.execute(
        select(QuotationRequest).where(QuotationRequest.flow_token == token)
    )
    quotation = result.scalar_one_or_none()

    if not quotation:
        return {"status": "unknown", "message": "Token no encontrado en DB"}

    try:
        # 2. Consultar Flow
        flow_status = await flow_api.get_payment_status(token)
        # Flow status: 1 (Pendiente), 2 (Pagado), 3 (Rechazado), 4 (Anulado)
        f_status = flow_status.get("status")
        f_order = flow_status.get("flowOrder")
        
        if f_status == 2:
            new_payment_status = "pagada"
        elif f_status in (3, 4):
            new_payment_status = "fallida"
        else:
            new_payment_status = "pendiente"

        quotation.payment_status = new_payment_status
        if f_order:
            quotation.flow_order = str(f_order)

        if new_payment_status == "pagada":
            quotation.request_status = "pagada"

        await db.commit()

        return {
            "status": new_payment_status,
            "quotation_id": str(quotation.id),
            "plan_name": quotation.plan_name,
        }

    except Exception as e:
        logger.error("Error consultando status a Flow: %s", e)
        # Si falla Flow, retornamos el status que tenemos en la BD
        return {
            "status": quotation.payment_status,
            "quotation_id": str(quotation.id),
            "plan_name": quotation.plan_name,
        }


@app.post("/api/cotizacion/webhook")
async def cotizacion_webhook_ipn(
    token: str = Form(...),
    db: AsyncSession = Depends(get_db),
):
    """
    Webhook / URL de confirmación de Flow.
    Flow nos manda un POST con el token oculto. 
    Llamamos a getStatus y actualizamos.
    """
    try:
        flow_status = await flow_api.get_payment_status(token)
        f_status = flow_status.get("status")
        f_order = flow_status.get("flowOrder")
        
        result = await db.execute(
            select(QuotationRequest).where(QuotationRequest.flow_token == token)
        )
        quotation = result.scalar_one_or_none()
        
        if quotation:
            if f_status == 2:
                quotation.payment_status = "pagada"
                quotation.request_status = "pagada"
            elif f_status in (3, 4):
                quotation.payment_status = "fallida"
            
            if f_order:
                quotation.flow_order = str(f_order)
                
            await db.commit()
            
        return {"status": "ok"}
    except Exception as e:
        logger.error("Error procesando Webhook de Flow: %s", e)
        return {"status": "error"}


# ── Admin Cotizaciones ──

@app.get(
    "/api/admin/cotizaciones",
    dependencies=[Depends(require_admin)],
)
async def admin_list_cotizaciones(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    status_filter: str | None = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """Lista todas las solicitudes de cotización (paginadas) para el panel admin."""
    try:
        offset = (page - 1) * limit

        query = select(QuotationRequest)

        if status_filter and status_filter in ("pendiente", "pagada", "contactada", "cancelada"):
            query = query.where(QuotationRequest.request_status == status_filter)

        # Total
        count_query = select(sa_func.count(QuotationRequest.id))
        if status_filter and status_filter in ("pendiente", "pagada", "contactada", "cancelada"):
            count_query = count_query.where(QuotationRequest.request_status == status_filter)

        total_q = await db.execute(count_query)
        total = total_q.scalar() or 0

        # Items
        items_q = await db.execute(
            query.order_by(desc(QuotationRequest.created_at))
            .offset(offset)
            .limit(limit)
        )
        items = items_q.scalars().all()

        return {
            "total": total,
            "page": page,
            "limit": limit,
            "items": [
                {
                    "id": str(item.id),
                    "plan_name": item.plan_name,
                    "payment_status": item.payment_status,
                    "request_status": item.request_status,
                    "flow_token": item.flow_token,
                    "flow_order": item.flow_order,
                    "contact_name": item.contact_name,
                    "contact_email": item.contact_email,
                    "contact_institution": item.contact_institution,
                    "contact_phone": item.contact_phone,
                    "amount": item.amount,
                    "created_at": item.created_at.isoformat() if item.created_at else None,
                    "contacted_at": item.contacted_at.isoformat() if item.contacted_at else None,
                    "contacted_by": item.contacted_by,
                }
                for item in items
            ],
        }
    except SQLAlchemyError as exc:
        logger.error("Error al listar cotizaciones: %s", exc)
        raise HTTPException(status_code=503, detail="Error de base de datos")


@app.patch(
    "/api/admin/cotizaciones/{cotizacion_id}/contactar",
    dependencies=[Depends(require_admin)],
)
async def admin_contactar_cotizacion(
    cotizacion_id: uuid.UUID,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """Marca una solicitud de cotización como contactada."""
    try:
        result = await db.execute(
            select(QuotationRequest).where(QuotationRequest.id == cotizacion_id)
        )
        quotation = result.scalar_one_or_none()

        if not quotation:
            raise HTTPException(status_code=404, detail="Solicitud de cotización no encontrada")

        if quotation.request_status == "contactada":
            return {
                "message": "La solicitud ya fue marcada como contactada",
                "quotation": {
                    "id": str(quotation.id),
                    "request_status": quotation.request_status,
                },
            }

        quotation.request_status = "contactada"
        quotation.contacted_at = sa_func.now()
        quotation.contacted_by = admin_user.email

        await db.commit()

        return {
            "message": "Solicitud marcada como contactada",
            "quotation": {
                "id": str(quotation.id),
                "request_status": quotation.request_status,
                "contacted_by": admin_user.email,
            },
        }
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        logger.error("Error al marcar cotización como contactada: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")


class CotizacionStatusUpdate(BaseModel):
    status: EstadoCotizacion


@app.patch(
    "/api/admin/cotizaciones/{cotizacion_id}/estado",
    dependencies=[Depends(require_admin)],
)
async def admin_actualizar_estado_cotizacion(
    cotizacion_id: uuid.UUID,
    body: CotizacionStatusUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Actualiza manualmente el estado de una cotización."""
    try:
        result = await db.execute(
            select(QuotationRequest).where(QuotationRequest.id == cotizacion_id)
        )
        quotation = result.scalar_one_or_none()

        if not quotation:
            raise HTTPException(status_code=404, detail="Cotización no encontrada")

        quotation.request_status = body.status
        await db.commit()

        return {"message": "Estado actualizado", "new_status": body.status}
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        logger.error("Error al actualizar estado cotización: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")


@app.delete(
    "/api/admin/cotizaciones/{cotizacion_id}",
    dependencies=[Depends(require_admin)],
)
async def admin_eliminar_cotizacion(
    cotizacion_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
):
    """Elimina permanentemente una cotización."""
    try:
        result = await db.execute(
            select(QuotationRequest).where(QuotationRequest.id == cotizacion_id)
        )
        quotation = result.scalar_one_or_none()

        if not quotation:
            raise HTTPException(status_code=404, detail="Cotización no encontrada")

        await db.delete(quotation)
        await db.commit()

        return {"message": "Cotización eliminada correctamente"}
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        logger.error("Error al eliminar cotización: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")


# ═══════════════════════════════════════════════
# NOTIFICATIONS & ALERTS ENDPOINTS
# ═══════════════════════════════════════════════

class NotificationCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    content: str = Field(..., min_length=1, max_length=5000)


@app.post("/api/admin/notifications")
async def create_notification(
    body: NotificationCreate,
    admin_user: User = Depends(require_admin),
    db: AsyncSession = Depends(get_db),
):
    """
    Crea una alerta/notificación institucional enviada por un admin a su misma institución.
    El dominio se deriva del correo del admin.
    """
    email = admin_user.email
    if "@" not in email:
        raise HTTPException(status_code=400, detail="El correo del administrador no tiene un formato válido.")
    domain = email.split("@")[1].strip()

    try:
        notification = InstitutionNotification(
            sender_id=admin_user.id,
            sender_email=email,
            domain=domain,
            title=body.title,
            content=body.content,
        )
        db.add(notification)
        await db.commit()
        await db.refresh(notification)

        return {
            "message": "Notificación enviada con éxito.",
            "notification": {
                "id": str(notification.id),
                "title": notification.title,
                "domain": notification.domain,
                "created_at": notification.created_at.isoformat(),
            }
        }
    except SQLAlchemyError as exc:
        logger.error("Error al crear notificación: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")


@app.get("/api/notifications")
async def get_notifications(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Obtiene todas las notificaciones/alertas pertenecientes al dominio institucional del usuario actual.
    Inyecta si la notificación fue leída o no basándose en user_notification_statuses.
    """
    email = current_user.email
    if "@" not in email:
        raise HTTPException(status_code=400, detail="El correo del usuario no tiene un formato válido.")
    domain = email.split("@")[1].strip()

    try:
        stmt = (
            select(
                InstitutionNotification,
                UserNotificationStatus.id.is_not(None).label("is_read")
            )
            .outerjoin(
                UserNotificationStatus,
                (InstitutionNotification.id == UserNotificationStatus.notification_id)
                & (UserNotificationStatus.user_id == current_user.id)
            )
            .where(InstitutionNotification.domain == domain)
            .order_by(desc(InstitutionNotification.created_at))
        )

        result = await db.execute(stmt)
        rows = result.all()

        notifications = []
        for row in rows:
            notif, is_read = row
            notifications.append({
                "id": str(notif.id),
                "sender_email": notif.sender_email,
                "domain": notif.domain,
                "title": notif.title,
                "content": notif.content,
                "created_at": notif.created_at.isoformat(),
                "is_read": bool(is_read),
            })

        return notifications
    except SQLAlchemyError as exc:
        logger.error("Error al obtener notificaciones: %s", exc)
        raise HTTPException(status_code=503, detail="Error de base de datos")


@app.post("/api/notifications/{notification_id}/read")
async def mark_notification_as_read(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """
    Marca una notificación específica como leída por el usuario actual.
    Inserta un registro en user_notification_statuses si no existía previamente.
    """
    try:
        email = current_user.email
        if "@" not in email:
            raise HTTPException(status_code=400, detail="El correo del usuario no tiene un formato válido.")
        domain = email.split("@")[1].strip()

        notif_result = await db.execute(
            select(InstitutionNotification).where(
                (InstitutionNotification.id == notification_id)
                & (InstitutionNotification.domain == domain)
            )
        )
        notif = notif_result.scalar_one_or_none()
        if not notif:
            raise HTTPException(status_code=404, detail="Notificación no encontrada o no pertenece a tu institución")

        status_result = await db.execute(
            select(UserNotificationStatus).where(
                (UserNotificationStatus.notification_id == notification_id)
                & (UserNotificationStatus.user_id == current_user.id)
            )
        )
        status_read = status_result.scalar_one_or_none()

        if not status_read:
            status_read = UserNotificationStatus(
                user_id=current_user.id,
                notification_id=notification_id,
                is_read=True,
            )
            db.add(status_read)
            await db.commit()

        return {"message": "Notificación marcada como leída con éxito."}
    except HTTPException:
        raise
    except SQLAlchemyError as exc:
        logger.error("Error al marcar notificación como leída: %s", exc)
        await db.rollback()
        raise HTTPException(status_code=503, detail="Error de base de datos")


