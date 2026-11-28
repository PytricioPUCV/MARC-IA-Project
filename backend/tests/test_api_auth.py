"""Health check, autenticación y control de acceso."""

import subprocess
import sys
import uuid
from datetime import timedelta
from pathlib import Path

import httpx
import pytest
from jose import jwt
from sqlalchemy.exc import SQLAlchemyError

import main
from conftest import crear_token, crear_usuario


def bearer(token):
    return {"Authorization": f"Bearer {token}"}


def test_health(client):
    respuesta = client.get("/api/health")
    assert respuesta.status_code == 200
    assert respuesta.json() == {"status": "ok", "ok": True}


# ── JWT ──
def test_sin_header_authorization(client):
    # FastAPI lo trata como parámetro obligatorio ausente.
    assert client.get("/api/user/me").status_code == 422


@pytest.mark.parametrize(
    "header",
    ["Token abc", "Bearer ", "Bearer no-es-un-jwt"],
)
def test_header_invalido(client, header):
    respuesta = client.get("/api/user/me", headers={"Authorization": header})
    assert respuesta.status_code == 401


def test_token_firmado_con_otro_secreto(client):
    token = crear_token({"user_id": str(uuid.uuid4())}, secret="otro-secreto")
    assert client.get("/api/user/me", headers=bearer(token)).status_code == 401


def test_token_expirado(client):
    token = crear_token(
        {"user_id": str(uuid.uuid4())}, expira_en=timedelta(seconds=-60)
    )
    assert client.get("/api/user/me", headers=bearer(token)).status_code == 401


def test_token_sin_user_id(client):
    respuesta = client.get("/api/user/me", headers=bearer(crear_token()))
    assert respuesta.status_code == 401
    assert respuesta.json()["detail"] == "Token malformado"


def test_usuario_del_token_no_existe(client, db):
    db.queue(None)
    token = crear_token({"user_id": str(uuid.uuid4())})
    assert client.get("/api/user/me", headers=bearer(token)).status_code == 404


def test_token_valido_devuelve_el_perfil(client, db):
    usuario = crear_usuario()
    db.queue(usuario)
    token = crear_token({"user_id": str(usuario.id)})

    respuesta = client.get("/api/user/me", headers=bearer(token))

    assert respuesta.status_code == 200
    assert respuesta.json()["email"] == usuario.email
    assert respuesta.json()["id"] == str(usuario.id)


def test_el_rol_se_toma_de_la_bd_y_no_del_token(client, db):
    estudiante = crear_usuario()
    db.queue(estudiante)
    token = crear_token({"user_id": str(estudiante.id), "role": "ADMIN"})
    respuesta = client.get("/api/admin/documents", headers=bearer(token))
    assert respuesta.status_code == 403


# ── Rutas protegidas ──
@pytest.mark.parametrize(
    "metodo, ruta",
    [
        ("get", "/api/admin/documents"),
        ("post", "/api/admin/reindex"),
        ("get", "/api/admin/analytics/summary"),
        ("get", "/api/admin/analytics/failed-queries"),
        ("get", "/api/admin/analytics/feedback"),
        ("get", "/api/admin/analytics/chat-logs"),
        ("get", "/api/admin/cotizaciones"),
        ("get", "/api/admin/suggestions/pending"),
        ("delete", f"/api/admin/cotizaciones/{uuid.uuid4()}"),
        ("patch", f"/api/admin/suggestions/{uuid.uuid4()}/approve"),
    ],
)
def test_estudiante_no_accede_a_rutas_admin(client, como_estudiante, metodo, ruta):
    assert client.request(metodo, ruta).status_code == 403


# ── Login con Google (userinfo simulado) ──
@pytest.fixture
def google(monkeypatch):
    """Simula la respuesta del endpoint userinfo de Google."""
    respuesta = {"status": 200, "json": {}}
    cliente_real = httpx.AsyncClient

    def handler(request):
        assert request.url.host == "www.googleapis.com"
        return httpx.Response(respuesta["status"], json=respuesta["json"])

    monkeypatch.setattr(
        main.httpx,
        "AsyncClient",
        lambda: cliente_real(transport=httpx.MockTransport(handler)),
    )
    return respuesta


def login(client):
    return client.post("/api/auth/google", json={"access_token": "token-google"})


def test_login_exige_access_token(client):
    assert client.post("/api/auth/google", json={}).status_code == 422


def test_login_con_token_de_google_invalido(client, google):
    google["status"] = 401
    assert login(client).status_code == 401


@pytest.mark.parametrize(
    "email",
    ["intruso@gmail.com", "intruso@falsopucv.cl", "intruso@pucv.cl.evil.com", ""],
)
def test_login_rechaza_dominios_no_institucionales(client, google, db, email):
    google["json"] = {"email": email}
    assert login(client).status_code == 403
    assert db.added == []


@pytest.mark.parametrize(
    "email, rol",
    [("alumno@mail.pucv.cl", "ESTUDIANTE"), ("admin@mail.pucv.cl", "ADMIN")],
)
def test_primer_login_crea_usuario_y_firma_jwt(client, google, db, email, rol):
    google["json"] = {"email": email, "name": "Nombre"}
    db.queue(None)

    respuesta = login(client)

    assert respuesta.status_code == 200
    assert db.added[0].role == rol
    assert db.commits == 1
    claims = jwt.decode(respuesta.json()["token"], main.JWT_SECRET, algorithms=["HS256"])
    assert claims["sub"] == email
    assert claims["role"] == rol
    assert claims["user_id"] == str(db.added[0].id)


def test_login_actualiza_usuario_existente(client, google, db):
    usuario = crear_usuario()
    google["json"] = {"email": usuario.email, "name": "Nombre Nuevo"}
    db.queue(usuario)

    assert login(client).status_code == 200
    assert usuario.full_name == "Nombre Nuevo"
    assert db.added == []


def test_login_con_bd_caida(client, google, db):
    google["json"] = {"email": "alumno@mail.pucv.cl"}
    db.queue(SQLAlchemyError("caída simulada"))
    assert login(client).status_code == 503
    assert db.rollbacks == 1


@pytest.mark.xfail(
    strict=True,
    reason="BUG: ADMIN_EMAILS no recorta espacios (ALLOWED_DOMAIN sí)",
)
def test_admin_emails_tolera_espacios_tras_la_coma():
    # La variable se interpreta al importar, por eso se usa otro proceso.
    codigo = (
        "import dotenv; dotenv.load_dotenv = lambda *a, **k: False\n"
        "import os; os.environ['ADMIN_EMAILS'] = 'a@pucv.cl, b@pucv.cl'\n"
        "import main; assert 'b@pucv.cl' in main.ADMIN_EMAILS, main.ADMIN_EMAILS\n"
    )
    proceso = subprocess.run(
        [sys.executable, "-c", codigo],
        cwd=Path(__file__).resolve().parents[1],
        capture_output=True,
    )
    assert proceso.returncode == 0
