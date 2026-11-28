"""Endpoints de la API: validaciones de entrada y flujos con dobles de prueba."""

import uuid

import pytest
from sqlalchemy.exc import SQLAlchemyError

import flow_api
import main
import rag_engine
from models import ChatLog, ChatSession, Message, QuotationRequest, Suggestion


# ── Detección de edificios ──
@pytest.mark.parametrize(
    "texto",
    ["¿Dónde queda el IBC?", "sede isabel brown", "Edificio Brown  Caces"],
)
def test_detect_building_reconoce_el_ibc(texto):
    assert main.detect_building(texto)["building"] == "IBC"


@pytest.mark.parametrize("texto", ["ibcx", "información sobre becas", ""])
def test_detect_building_ignora_otros_textos(texto):
    assert main.detect_building(texto) is None


# ── Chat ──
@pytest.fixture
def rag(monkeypatch):
    """Reemplaza el motor RAG completo (ChromaDB + DeepSeek)."""
    llamadas = []

    def chat_falso(consulta, reduced_mobility=False):
        llamadas.append((consulta, reduced_mobility))
        return {
            "consulta": consulta,
            "respuesta": "Respuesta simulada",
            "documentos": [],
            "total_docs": 0,
            "is_fallback": True,
            "fallback_reason": "no_documents",
        }

    monkeypatch.setattr(rag_engine, "chat", chat_falso)
    return llamadas


@pytest.mark.parametrize(
    "cuerpo",
    [
        {},
        {"consulta": ""},
        {"consulta": "a" * 2001},
        {"consulta": "hola", "session_id": "no-es-uuid"},
    ],
)
def test_chat_valida_la_entrada(client, como_estudiante, rag, cuerpo):
    assert client.post("/api/chat", json=cuerpo).status_code == 422
    assert rag == []


def test_chat_crea_sesion_y_registra_la_consulta(client, como_estudiante, db, rag):
    consulta = "¿Dónde queda el IBC? " + "x" * 60

    respuesta = client.post("/api/chat", json={"consulta": consulta})

    assert respuesta.status_code == 200
    cuerpo = respuesta.json()
    sesion = next(o for o in db.added if isinstance(o, ChatSession))
    mensajes = [o for o in db.added if isinstance(o, Message)]
    log = next(o for o in db.added if isinstance(o, ChatLog))
    assert cuerpo["session_id"] == str(sesion.id)
    assert cuerpo["building_image"]["building"] == "IBC"
    assert sesion.title == consulta[:50] + "..."
    assert [m.role for m in mensajes] == ["usuario", "bot"]
    assert log.is_fallback is True
    assert log.retrieved_documents is None
    assert db.commits == 1
    assert rag == [(consulta, False)]


def test_chat_propaga_la_preferencia_de_movilidad(client, como_estudiante, rag):
    como_estudiante.reduced_mobility = True
    client.post("/api/chat", json={"consulta": "ruta"})
    assert rag == [("ruta", True)]


def test_chat_en_sesion_ajena_o_inexistente(client, como_estudiante, db, rag):
    db.queue(None)
    respuesta = client.post(
        "/api/chat", json={"consulta": "hola", "session_id": str(uuid.uuid4())}
    )
    assert respuesta.status_code == 404
    assert rag == []


# ── Sesiones ──
def test_crear_sesion(client, como_estudiante, db):
    respuesta = client.post("/api/sessions")
    assert respuesta.status_code == 200
    assert respuesta.json()["title"] == "Nueva conversación"
    assert db.added[0].user_id == como_estudiante.id


def test_mensajes_de_sesion_inexistente(client, como_estudiante, db):
    db.queue(None)
    assert client.get(f"/api/sessions/{uuid.uuid4()}/messages").status_code == 404


def test_listar_sesiones_con_bd_caida(client, como_estudiante, db):
    db.queue(SQLAlchemyError("caída simulada"))
    assert client.get("/api/sessions").status_code == 503


def test_session_id_invalido_en_la_ruta(client, como_estudiante):
    assert client.delete("/api/sessions/123").status_code == 422


# ── Preferencias y feedback ──
def test_actualizar_preferencias(client, como_estudiante, db):
    respuesta = client.patch("/api/user/preferences", json={"reduced_mobility": True})
    assert respuesta.status_code == 200
    assert como_estudiante.reduced_mobility is True
    assert db.commits == 1


FEEDBACK = {"question": "p", "answer": "r", "feedback_type": "positive", "rating": 7}


@pytest.mark.parametrize(
    "cambio",
    [
        {"feedback_type": "neutral"},
        {"rating": 0},
        {"rating": 8},
        {"question": ""},
        {"answer": ""},
        {"comment": "a" * 2001},
    ],
)
def test_feedback_valida_la_entrada(client, como_estudiante, db, cambio):
    respuesta = client.post("/api/feedback", json={**FEEDBACK, **cambio})
    assert respuesta.status_code == 422
    assert db.added == []


def test_feedback_se_guarda(client, como_estudiante, db):
    respuesta = client.post("/api/feedback", json=FEEDBACK)
    assert respuesta.status_code == 200
    assert db.added[0].user_email == como_estudiante.email
    assert db.commits == 1


def test_feedback_con_bd_caida(client, como_estudiante, db):
    db.commit_error = SQLAlchemyError("caída simulada")
    assert client.post("/api/feedback", json=FEEDBACK).status_code == 503
    assert db.rollbacks == 1


# ── Sugerencias ──
def sugerencia(status="Pendiente"):
    return Suggestion(
        id=uuid.uuid4(), title="Ascensor", description="Fuera de servicio",
        status=status,
    )


@pytest.fixture
def reindexado(monkeypatch):
    """approve_suggestion importa la función en el momento de la llamada."""
    import admin_service

    llamadas = []
    monkeypatch.setattr(
        admin_service, "reindexar_chromadb", lambda: llamadas.append(True)
    )
    return llamadas


def test_crear_sugerencia_queda_pendiente(client, como_estudiante, db):
    respuesta = client.post(
        "/api/suggestions", json={"title": "Luz", "description": "Foco quemado"}
    )
    assert respuesta.status_code == 200
    assert respuesta.json()["suggestion"]["status"] == "Pendiente"


def test_aprobar_sugerencia_la_publica_en_la_base(
    client, como_admin, db, reindexado, carpeta_documentos
):
    pendiente = sugerencia()
    db.queue(pendiente)

    respuesta = client.patch(f"/api/admin/suggestions/{pendiente.id}/approve")

    assert respuesta.status_code == 200
    assert pendiente.status == "Aprobada"
    assert reindexado == [True]
    reporte = carpeta_documentos / pendiente.kb_document_path
    assert "Fuera de servicio" in reporte.read_text(encoding="utf-8")


def test_aprobar_dos_veces_no_reindexa(client, como_admin, db, reindexado):
    aprobada = sugerencia("Aprobada")
    db.queue(aprobada)
    respuesta = client.patch(f"/api/admin/suggestions/{aprobada.id}/approve")
    assert respuesta.status_code == 200
    assert reindexado == []


def test_rechazar_sugerencia(client, como_admin, db):
    pendiente = sugerencia()
    db.queue(pendiente)
    client.patch(f"/api/admin/suggestions/{pendiente.id}/reject")
    assert pendiente.status == "Rechazada"
    assert pendiente.validated_by == como_admin.email


def test_rechazar_sugerencia_inexistente(client, como_admin, db):
    db.queue(None)
    respuesta = client.patch(f"/api/admin/suggestions/{uuid.uuid4()}/reject")
    assert respuesta.status_code == 404


def test_no_se_puede_aprobar_una_sugerencia_rechazada(
    client, como_admin, db, reindexado, carpeta_documentos
):
    rechazada = sugerencia("Rechazada")
    db.queue(rechazada)
    respuesta = client.patch(f"/api/admin/suggestions/{rechazada.id}/approve")
    assert respuesta.status_code == 409
    assert rechazada.status == "Rechazada"
    assert list(carpeta_documentos.iterdir()) == []
    assert reindexado == []
    assert db.commits == 0


# ── Documentos (admin) ──
def subir(client, nombre, contenido=b"# Doc"):
    return client.post(
        "/api/admin/documents", files={"file": (nombre, contenido, "text/markdown")}
    )


def test_ciclo_de_vida_de_un_documento(client, como_admin):
    assert subir(client, "doc.md").status_code == 200
    assert [d["path"] for d in client.get("/api/admin/documents").json()] == ["doc.md"]
    assert client.put(
        "/api/admin/documents/doc.md", json={"content": "nuevo"}
    ).status_code == 200
    assert client.get("/api/admin/documents/doc.md").json()["content"] == "nuevo"
    assert client.delete("/api/admin/documents/doc.md").status_code == 200
    assert client.get("/api/admin/documents/doc.md").status_code == 404


def test_subir_documento_duplicado(client, como_admin):
    subir(client, "doc.md")
    assert subir(client, "doc.md").status_code == 409


@pytest.mark.parametrize(
    "nombre, contenido",
    [("virus.exe", b"x"), ("../fuera.md", b"x"), ("binario.md", b"\xff\xfe\x00")],
)
def test_subir_documento_invalido(client, como_admin, nombre, contenido):
    assert subir(client, nombre, contenido).status_code == 400


def test_path_traversal_por_url_es_rechazado(client, como_admin):
    respuesta = client.get("/api/admin/documents/%2E%2E%2F%2E%2E%2Fsecreto.md")
    assert respuesta.status_code == 400


def test_actualizar_con_contenido_vacio(client, como_admin):
    respuesta = client.put("/api/admin/documents/doc.md", json={"content": ""})
    assert respuesta.status_code == 422


def test_actualizar_documento_inexistente_responde_404(
    client, como_admin, carpeta_documentos
):
    respuesta = client.put(
        "/api/admin/documents/nueva/no.md", json={"content": "x"}
    )
    assert respuesta.status_code == 404
    assert list(carpeta_documentos.iterdir()) == []


@pytest.mark.parametrize("query", ["page=0", "limit=0", "limit=101", "page=abc"])
def test_paginacion_invalida(client, como_admin, query):
    respuesta = client.get(f"/api/admin/analytics/chat-logs?{query}")
    assert respuesta.status_code == 422


def test_resumen_de_analiticas_sin_datos_no_divide_por_cero(client, como_admin, db):
    # 7 totales + 14 consultas diarias + motivos de fallback
    db.queue(*[0] * 21, [])
    respuesta = client.get("/api/admin/analytics/summary")
    assert respuesta.status_code == 200
    assert respuesta.json()["fallback_rate"] == 0
    assert respuesta.json()["satisfaction_rate"] == 0
    assert len(respuesta.json()["daily_stats"]) == 7


@pytest.mark.parametrize(
    "cuerpo",
    [{"title": "", "content": "c"}, {"title": "t", "content": ""}, {"title": "t"}],
)
def test_notificacion_valida_la_entrada(client, como_admin, cuerpo):
    assert client.post("/api/admin/notifications", json=cuerpo).status_code == 422


def test_notificacion_usa_el_dominio_del_admin(client, como_admin, db):
    respuesta = client.post(
        "/api/admin/notifications", json={"title": "Aviso", "content": "Texto"}
    )
    assert respuesta.status_code == 200
    assert respuesta.json()["notification"]["domain"] == "mail.pucv.cl"


# ── Cotizaciones y pagos (Flow simulado) ──
COTIZACION = {
    "plan_name": "alto",
    "contact_name": "Ana Pérez",
    "contact_email": "ana@institucion.cl",
}


@pytest.fixture
def flow(monkeypatch):
    """Simula Flow.cl como configurado y registra las órdenes creadas."""
    estado = {"ordenes": [], "pago": {"status": 2, "flowOrder": 123}}

    async def crear(**kwargs):
        estado["ordenes"].append(kwargs)
        return {"url": "http://flow.test/pay", "token": "tok"}

    async def consultar(token):
        return estado["pago"]

    monkeypatch.setattr(main, "FLOW_API_KEY", "clave-falsa")
    monkeypatch.setattr(flow_api, "create_payment", crear)
    monkeypatch.setattr(flow_api, "get_payment_status", consultar)
    return estado


def test_cotizacion_sin_flow_configurado(client, db):
    assert client.post("/api/cotizacion", json=COTIZACION).status_code == 503
    assert db.added == []


def test_cotizacion_con_plan_invalido(client, flow):
    respuesta = client.post("/api/cotizacion", json={**COTIZACION, "plan_name": "x"})
    assert respuesta.status_code == 422
    assert flow["ordenes"] == []


def test_cotizacion_con_email_invalido_no_llega_a_flow(client, db, flow):
    datos = {**COTIZACION, "contact_email": "no-es-un-correo"}
    assert client.post("/api/cotizacion", json=datos).status_code == 422
    assert flow["ordenes"] == []
    assert db.added == []


def test_cotizacion_devuelve_url_de_pago(client, db, flow):
    respuesta = client.post("/api/cotizacion", json=COTIZACION)
    assert respuesta.status_code == 200
    assert respuesta.json()["checkout_url"] == "http://flow.test/pay?token=tok"
    assert flow["ordenes"][0]["amount"] == main.COTIZACION_AMOUNT
    assert db.added[0].flow_token == "tok"


def test_cotizacion_cuando_flow_falla(client, db, flow, monkeypatch):
    async def fallar(**kwargs):
        raise RuntimeError("Flow caído")

    monkeypatch.setattr(flow_api, "create_payment", fallar)
    assert client.post("/api/cotizacion", json=COTIZACION).status_code == 502
    assert db.rollbacks == 1
    assert db.commits == 0


@pytest.mark.parametrize(
    "codigo, esperado",
    [(1, "pendiente"), (2, "pagada"), (3, "fallida"), (4, "fallida")],
)
def test_estado_de_pago_segun_flow(client, db, flow, codigo, esperado):
    cotizacion = QuotationRequest(
        id=uuid.uuid4(), plan_name="alto",
        payment_status="pendiente", request_status="pendiente",
    )
    flow["pago"] = {"status": codigo, "flowOrder": 99}
    db.queue(cotizacion)

    respuesta = client.get("/api/cotizacion/status?token=tok")

    assert respuesta.json()["status"] == esperado
    assert cotizacion.flow_order == "99"


def test_estado_de_token_desconocido(client, db):
    db.queue(None)
    respuesta = client.get("/api/cotizacion/status?token=nada")
    assert respuesta.json()["status"] == "unknown"


def test_retorno_de_flow_redirige_al_frontend(client):
    respuesta = client.post(
        "/api/cotizacion/return", data={"token": "tok"}, follow_redirects=False
    )
    assert respuesta.status_code == 302
    assert respuesta.headers["location"] == (
        "http://frontend.test/cotizacion/resultado?token=tok"
    )


@pytest.mark.parametrize("ruta", ["/api/cotizacion/return", "/api/cotizacion/webhook"])
def test_callbacks_de_flow_exigen_token(client, ruta):
    assert client.post(ruta, data={}).status_code == 422


@pytest.mark.parametrize("estado", ["cualquier-cosa", "", "Pagada"])
def test_estado_de_cotizacion_arbitrario_es_rechazado(
    client, como_admin, db, estado
):
    respuesta = client.patch(
        f"/api/admin/cotizaciones/{uuid.uuid4()}/estado",
        json={"status": estado},
    )
    assert respuesta.status_code == 422
    assert db.commits == 0


@pytest.mark.parametrize(
    "estado", ["pendiente", "pagada", "contactada", "cancelada"]
)
def test_estado_de_cotizacion_valido_se_guarda(client, como_admin, db, estado):
    cotizacion = QuotationRequest(id=uuid.uuid4(), plan_name="alto")
    db.queue(cotizacion)
    respuesta = client.patch(
        f"/api/admin/cotizaciones/{cotizacion.id}/estado",
        json={"status": estado},
    )
    assert respuesta.status_code == 200
    assert cotizacion.request_status == estado
