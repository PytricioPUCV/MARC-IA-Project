"""
Solicitudes de privacidad: formulario público, gestión por administradores y
garantía de que nunca se publican ni se indexan.

Se prueban contra una base SQL real (SQLite en memoria).
"""

import uuid

import httpx
import pytest
from sqlalchemy.exc import SQLAlchemyError

import admin_service
import main
from conftest import crear_token, crear_usuario
from database import get_db
from models import PrivacyRequest, Suggestion, User
from test_privacidad import contar, eliminar_via_api, filas, sesiones, usuario  # noqa: F401

SOLICITUD = {
    "contact_email": "persona@correo.cl",
    "request_type": "acceso",
    "description": "Quiero saber qué datos míos guardan.",
}


@pytest.fixture
async def api(sesiones):  # noqa: F811
    """Cliente HTTP sobre la app real; `api.como(user)` inicia sesión."""

    async def override_get_db():
        async with sesiones() as db:
            yield db

    main.app.dependency_overrides[get_db] = override_get_db
    transporte = httpx.ASGITransport(app=main.app)
    async with httpx.AsyncClient(transport=transporte, base_url="http://test") as cliente:

        def como(user):
            main.app.dependency_overrides[main.get_optional_user] = lambda: user
            main.app.dependency_overrides[main.get_current_user] = lambda: user

        cliente.como = como
        yield cliente
    main.app.dependency_overrides.clear()


async def guardar(sesiones, *objetos):  # noqa: F811
    async with sesiones() as db:
        db.add_all(objetos)
        await db.commit()


def enviar(api, **cambios):
    return api.post("/api/privacy-requests", json={**SOLICITUD, **cambios})


# ── Formulario público ──
async def test_cualquiera_puede_enviar_sin_cuenta(api, sesiones):  # noqa: F811
    respuesta = await enviar(api)

    assert respuesta.status_code == 200
    [guardada] = await filas(sesiones, PrivacyRequest)
    assert guardada.contact_email == "persona@correo.cl"
    assert guardada.status == "pendiente"
    assert guardada.verified is False
    assert guardada.user_id is None


async def test_admite_mucho_mas_que_una_sugerencia(api, sesiones):  # noqa: F811
    texto = "a" * 5000
    assert (await enviar(api, description=texto)).status_code == 200
    [guardada] = await filas(sesiones, PrivacyRequest)
    assert guardada.description == texto


@pytest.mark.parametrize(
    "cambios",
    [
        {"description": "a" * 5001},
        {"description": "corta"},
        {"description": "          x          "},
        {"contact_email": "no-es-un-correo"},
        {"request_type": "otra-cosa"},
    ],
)
async def test_valida_la_entrada(api, sesiones, cambios):  # noqa: F811
    assert (await enviar(api, **cambios)).status_code == 422
    assert await contar(sesiones, PrivacyRequest) == 0


async def test_con_sesion_usa_el_correo_de_la_cuenta(api, sesiones):  # noqa: F811
    ana = usuario("ana@mail.pucv.cl")
    await guardar(sesiones, ana)
    api.como(ana)

    await enviar(api, contact_email="suplantada@correo.cl")

    [guardada] = await filas(sesiones, PrivacyRequest)
    assert guardada.contact_email == "ana@mail.pucv.cl"
    assert guardada.verified is True
    assert guardada.user_id == ana.id


async def test_el_campo_trampa_descarta_envios_automaticos(api, sesiones):  # noqa: F811
    respuesta = await enviar(api, website="http://spam.example")

    assert respuesta.status_code == 200
    assert await contar(sesiones, PrivacyRequest) == 0


async def test_limite_diario_por_correo(api, sesiones):  # noqa: F811
    for _ in range(main.MAX_SOLICITUDES_POR_DIA):
        assert (await enviar(api)).status_code == 200

    assert (await enviar(api)).status_code == 429
    assert (await enviar(api, contact_email="otra@correo.cl")).status_code == 200


async def test_una_cuenta_no_queda_bloqueada_por_envios_anonimos(api, sesiones):  # noqa: F811
    ana = usuario("ana@mail.pucv.cl")
    await guardar(sesiones, ana)
    for _ in range(main.MAX_SOLICITUDES_POR_DIA):
        await enviar(api, contact_email=ana.email)

    api.como(ana)

    assert (await enviar(api)).status_code == 200


async def test_limite_global_para_envios_sin_cuenta(api, monkeypatch):
    monkeypatch.setattr(main, "MAX_ANONIMAS_POR_HORA", 2)
    for n in range(2):
        await enviar(api, contact_email=f"p{n}@correo.cl")

    assert (await enviar(api, contact_email="p9@correo.cl")).status_code == 429


async def test_error_de_base_de_datos(client, db):
    db.queue(SQLAlchemyError("caída simulada"))

    respuesta = client.post("/api/privacy-requests", json=SOLICITUD)

    assert respuesta.status_code == 503
    assert db.added == []


# ── Sesión opcional ──
@pytest.mark.parametrize("cabecera", [None, "Bearer basura", "Token x"])
async def test_sesion_ausente_o_invalida_cuenta_como_anonima(db, cabecera):
    assert await main.get_optional_user(cabecera, db) is None


async def test_sesion_valida_identifica_al_usuario(db):
    ana = crear_usuario()
    db.queue(ana)
    token = crear_token({"user_id": str(ana.id)})

    assert await main.get_optional_user(f"Bearer {token}", db) is ana


# ── Nunca se publica ni se indexa ──
async def test_no_llega_a_sugerencias_documentos_ni_al_indice(
    api, sesiones, carpeta_documentos, monkeypatch  # noqa: F811
):
    def prohibido(*args, **kwargs):
        raise AssertionError("una solicitud de privacidad no debe tocar la base de conocimiento")

    monkeypatch.setattr(admin_service, "reindexar_chromadb", prohibido)
    monkeypatch.setattr(admin_service, "escribir_documento", prohibido)
    monkeypatch.setattr(main, "svc_reindexar", prohibido)
    monkeypatch.setattr(main, "svc_escribir", prohibido)
    jefa = usuario("jefa@mail.pucv.cl", "ADMIN")
    await guardar(sesiones, jefa)

    await enviar(api)
    [guardada] = await filas(sesiones, PrivacyRequest)
    api.como(jefa)

    assert (await api.get("/api/admin/suggestions/pending")).json() == []
    # Como sugerencia no existe: no hay forma de aprobarla.
    aprobar = await api.patch(f"/api/admin/suggestions/{guardada.id}/approve")
    assert aprobar.status_code == 404
    await api.patch(f"/api/admin/privacy-requests/{guardada.id}/resolver")

    assert await contar(sesiones, Suggestion) == 0
    assert list(carpeta_documentos.iterdir()) == []


# ── Administración ──
@pytest.mark.parametrize(
    "metodo, ruta",
    [
        ("get", "/api/admin/privacy-requests"),
        ("patch", f"/api/admin/privacy-requests/{uuid.uuid4()}/resolver"),
    ],
)
def test_solo_administradores(client, como_estudiante, metodo, ruta):
    assert client.request(metodo, ruta).status_code == 403


async def test_el_admin_lista_y_resuelve(api, sesiones):  # noqa: F811
    jefa = usuario("jefa@mail.pucv.cl", "ADMIN")
    await guardar(sesiones, jefa)
    await enviar(api)
    api.como(jefa)

    pendientes = (await api.get("/api/admin/privacy-requests")).json()
    assert pendientes["total"] == 1
    [item] = pendientes["items"]
    assert item["description"] == SOLICITUD["description"]
    assert item["verified"] is False

    resolver = await api.patch(f"/api/admin/privacy-requests/{item['id']}/resolver")
    assert resolver.status_code == 200

    assert (await api.get("/api/admin/privacy-requests")).json()["total"] == 0
    resueltas = (await api.get("/api/admin/privacy-requests?status=resuelta")).json()
    assert resueltas["items"][0]["resolved_by"] == jefa.email
    assert resueltas["items"][0]["resolved_at"]


async def test_resolver_una_solicitud_inexistente(api, sesiones):  # noqa: F811
    api.como(usuario("jefa@mail.pucv.cl", "ADMIN"))
    respuesta = await api.patch(f"/api/admin/privacy-requests/{uuid.uuid4()}/resolver")
    assert respuesta.status_code == 404


async def test_filtro_de_estado_invalido(client, como_admin):
    assert client.get("/api/admin/privacy-requests?status=x").status_code == 422


# ── Eliminación de la cuenta ──
async def test_borrar_la_cuenta_conserva_la_solicitud_para_responderla(sesiones):  # noqa: F811
    ana = usuario("ana@mail.pucv.cl")
    await guardar(sesiones, ana)
    await guardar(sesiones, PrivacyRequest(
        user_id=ana.id, contact_email=ana.email, verified=True,
        request_type="cancelacion", description="Borren mis datos.",
        resolved_by=ana.email,
    ))

    assert (await eliminar_via_api(sesiones, ana)).status_code == 200

    assert await filas(sesiones, User) == []
    [restante] = await filas(sesiones, PrivacyRequest)
    assert restante.user_id is None
    assert restante.contact_email == "ana@mail.pucv.cl"
    assert restante.resolved_by is None
