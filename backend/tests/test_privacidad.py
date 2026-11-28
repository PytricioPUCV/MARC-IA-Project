"""
Privacidad: borrado de cuenta y datos que llegan al índice de búsqueda.

El borrado se prueba contra una base SQL real (SQLite en memoria), para que las
condiciones y las cascadas se ejecuten de verdad.
"""

import importlib
import sys
import uuid
from types import ModuleType

import httpx
import pytest
from sqlalchemy import event, func, select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

import main
from database import Base, get_db
from models import (
    ChatLog,
    ChatSession,
    Feedback,
    Message,
    QuotationRequest,
    Suggestion,
    User,
)

ANA = "ana@mail.pucv.cl"
BETO = "beto@mail.pucv.cl"


@pytest.fixture
async def sesiones():
    engine = create_async_engine("sqlite+aiosqlite://", poolclass=StaticPool)

    @event.listens_for(engine.sync_engine, "connect")
    def activar_claves_foraneas(conexion, _):
        conexion.execute("PRAGMA foreign_keys=ON")

    async with engine.begin() as conexion:
        await conexion.run_sync(Base.metadata.create_all)
    yield async_sessionmaker(engine, expire_on_commit=False)
    await engine.dispose()


def datos_de(user):
    """Un registro de cada tipo asociado a la persona."""
    sesion = ChatSession(user_id=user.id, title="Conversación")
    identidad = {"user_id": user.id, "user_email": user.email}
    return sesion, [
        ChatLog(question="p", answer="r", **identidad),
        Feedback(question="p", answer="r", feedback_type="positive", **identidad),
        Suggestion(title="pendiente", description="d", status="Pendiente", **identidad),
        Suggestion(title="rechazada", description="d", status="Rechazada", **identidad),
        Suggestion(title="aprobada", description="d", status="Aprobada", **identidad),
    ]


async def poblar(sesiones, *usuarios):
    async with sesiones() as db:
        for user in usuarios:
            db.add(user)
            await db.flush()
            sesion, registros = datos_de(user)
            db.add_all([sesion, *registros])
            await db.flush()
            db.add(Message(session_id=sesion.id, user_id=user.id, role="usuario", content="p"))
            db.add(Message(session_id=sesion.id, user_id=None, role="bot", content="r"))
        await db.commit()


async def eliminar_via_api(sesiones, user):
    async def override_get_db():
        async with sesiones() as db:
            yield db

    # El usuario debe pertenecer a la misma sesión que usa el endpoint.
    async def usuario_en_sesion(db=main.Depends(get_db)):
        return await db.get(User, user.id)

    main.app.dependency_overrides[get_db] = override_get_db
    main.app.dependency_overrides[main.get_current_user] = usuario_en_sesion
    try:
        transporte = httpx.ASGITransport(app=main.app)
        async with httpx.AsyncClient(transport=transporte, base_url="http://test") as cliente:
            return await cliente.delete("/api/user/account")
    finally:
        main.app.dependency_overrides.clear()


async def filas(sesiones, modelo, *condiciones):
    async with sesiones() as db:
        return (await db.execute(select(modelo).where(*condiciones))).scalars().all()


async def contar(sesiones, modelo):
    async with sesiones() as db:
        return await db.scalar(select(func.count()).select_from(modelo))


def usuario(email, role="ESTUDIANTE"):
    return User(email=email, full_name=email.split("@")[0], role=role)


async def test_borrar_la_cuenta_elimina_sus_registros(sesiones):
    ana, beto = usuario(ANA), usuario(BETO)
    await poblar(sesiones, ana, beto)

    respuesta = await eliminar_via_api(sesiones, ana)

    assert respuesta.status_code == 200
    assert await filas(sesiones, User, User.email == ANA) == []
    for modelo in (ChatLog, Feedback, Suggestion):
        assert await filas(sesiones, modelo, modelo.user_email == ANA) == [], modelo
    assert await contar(sesiones, ChatSession) == 1
    assert await contar(sesiones, Message) == 2


async def test_borrar_la_cuenta_no_toca_a_otras_personas(sesiones):
    ana, beto = usuario(ANA), usuario(BETO)
    await poblar(sesiones, ana, beto)

    await eliminar_via_api(sesiones, ana)

    assert len(await filas(sesiones, ChatLog, ChatLog.user_email == BETO)) == 1
    assert len(await filas(sesiones, Feedback, Feedback.user_email == BETO)) == 1
    assert len(await filas(sesiones, Suggestion, Suggestion.user_email == BETO)) == 3


async def test_la_sugerencia_aprobada_queda_anonima(sesiones):
    ana = usuario(ANA)
    await poblar(sesiones, ana)

    await eliminar_via_api(sesiones, ana)

    [restante] = await filas(sesiones, Suggestion)
    assert restante.status == "Aprobada"
    assert restante.user_id is None
    assert restante.user_email is None


async def test_borra_registros_antiguos_sin_user_id(sesiones):
    ana = usuario(ANA)
    await poblar(sesiones, ana)
    async with sesiones() as db:
        db.add(ChatLog(question="vieja", answer="r", user_id=None, user_email=ANA))
        await db.commit()

    await eliminar_via_api(sesiones, ana)

    assert await contar(sesiones, ChatLog) == 0


async def test_borrar_un_admin_quita_su_correo_de_lo_que_gestiono(sesiones):
    admin, beto = usuario("jefa@mail.pucv.cl", "ADMIN"), usuario(BETO)
    await poblar(sesiones, admin, beto)
    async with sesiones() as db:
        db.add(Suggestion(
            title="validada", description="d", status="Aprobada",
            user_id=beto.id, user_email=BETO, validated_by=admin.email,
        ))
        db.add(QuotationRequest(
            plan_name="alto", contact_name="C", contact_email="c@x.cl",
            contacted_by=admin.email,
        ))
        await db.commit()

    await eliminar_via_api(sesiones, admin)

    assert await filas(sesiones, Suggestion, Suggestion.validated_by.is_not(None)) == []
    [cotizacion] = await filas(sesiones, QuotationRequest)
    assert cotizacion.contacted_by is None
    assert cotizacion.contact_email == "c@x.cl"


async def test_si_falla_la_base_no_se_borra_nada(client, como_estudiante, db):
    db.queue(SQLAlchemyError("caída simulada"))

    respuesta = client.delete("/api/user/account")

    assert respuesta.status_code == 503
    assert db.rollbacks == 1
    assert db.commits == 0


# ── Datos que se indexan en ChromaDB y llegan a la IA ──
@pytest.fixture
def procesador(monkeypatch):
    """Importa procesar_chromadb sin cargar ChromaDB ni el modelo de embeddings."""
    chroma, ajustes, st = (
        ModuleType("chromadb"), ModuleType("chromadb.config"),
        ModuleType("sentence_transformers"),
    )
    ajustes.Settings = dict
    st.SentenceTransformer = lambda nombre: None
    for modulo in (chroma, ajustes, st):
        monkeypatch.setitem(sys.modules, modulo.__name__, modulo)
    monkeypatch.delitem(sys.modules, "scripts.procesar_chromadb", raising=False)
    modulo = importlib.import_module("scripts.procesar_chromadb")
    yield modulo
    sys.modules.pop("scripts.procesar_chromadb", None)


@pytest.mark.parametrize(
    "linea",
    [
        "Validado por: jefa@mail.pucv.cl",
        "**Validado por:** jefa@mail.pucv.cl",
        "- validado por : jefa@mail.pucv.cl",
        "Validado por: jefa@mail.pucv.cl\r",
    ],
)
def test_quita_la_linea_del_validador(procesador, linea):
    original = f"# Reporte\n\nEstado: Aprobado\n{linea}\n\nEl ascensor no funciona."

    limpio = procesador.quitar_datos_del_validador(original)

    assert "jefa@mail.pucv.cl" not in limpio
    assert "Estado: Aprobado" in limpio
    assert "El ascensor no funciona." in limpio


def test_conserva_otros_correos_y_menciones(procesador):
    texto = "El trámite es validado por: la escuela. Escribe a docencia@pucv.cl"
    assert procesador.quitar_datos_del_validador(texto) == texto


def test_el_correo_no_llega_a_los_fragmentos_indexados(procesador):
    indexados = []
    instancia = procesador.ProcesadorChromaDB.__new__(procesador.ProcesadorChromaDB)
    instancia.generar_embedding = lambda texto: [0.0]
    instancia.coleccion = type(
        "Coleccion", (), {"add": lambda self, **kw: indexados.extend(kw["documents"])}
    )()

    instancia.agregar_documento(
        "reporte",
        "[Categoria: Reportes]\n\n# Reporte\nValidado por: jefa@mail.pucv.cl\nDetalle.",
    )

    assert indexados
    assert all("jefa@mail.pucv.cl" not in fragmento for fragmento in indexados)
    assert "Detalle." in " ".join(indexados)


def test_los_reportes_nuevos_no_guardan_el_correo(
    client, como_admin, db, carpeta_documentos, monkeypatch
):
    import admin_service

    monkeypatch.setattr(admin_service, "reindexar_chromadb", lambda: None)
    pendiente = Suggestion(
        id=uuid.uuid4(), title="Ascensor",
        description="Fuera de servicio", status="Pendiente",
    )
    db.queue(pendiente)

    client.patch(f"/api/admin/suggestions/{pendiente.id}/approve")

    reporte = (carpeta_documentos / pendiente.kb_document_path).read_text(encoding="utf-8")
    assert como_admin.email not in reporte
    assert "Validado por" not in reporte
    # La base de datos conserva quién validó, para el seguimiento interno.
    assert pendiente.validated_by == como_admin.email
