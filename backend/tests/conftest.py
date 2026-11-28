"""
Configuración común de los tests.

Los tests son herméticos: no usan PostgreSQL, ChromaDB, DeepSeek, Google ni
Flow, no leen los archivos .env locales y no escriben en la base de
conocimiento real.
"""

import os
import socket
import uuid
from datetime import datetime, timedelta, timezone

import dotenv
import httpx
import pytest

# ── Entorno dummy: debe quedar listo ANTES de importar la aplicación ──
TEST_ENV = {
    "DATABASE_URL": "postgresql+asyncpg://test:test@127.0.0.1:1/test",
    "JWT_SECRET": "secreto-exclusivo-para-tests-no-usar-en-produccion",
    "GOOGLE_CLIENT_ID": "test.apps.googleusercontent.com",
    "ALLOWED_DOMAIN": "pucv.cl,mail.pucv.cl",
    "ADMIN_EMAILS": "admin@mail.pucv.cl",
    "FRONTEND_URL": "http://frontend.test",
    "BACKEND_URL": "http://backend.test",
    "DEEPSEEK_API_KEY": "",
    "FLOW_API_KEY": "",
    "FLOW_SECRET_KEY": "",
    "FLOW_URL": "http://flow.test/api",
}
os.environ.update(TEST_ENV)
os.environ.pop("ENV_MODE", None)
# main.py y database.py llaman a load_dotenv(): se anula para ignorar los .env.
dotenv.load_dotenv = lambda *args, **kwargs: False

from fastapi.testclient import TestClient  # noqa: E402
from jose import jwt  # noqa: E402

import admin_service  # noqa: E402
import main  # noqa: E402
from database import get_db  # noqa: E402
from models import User  # noqa: E402


# ── Red de seguridad ──
@pytest.fixture(autouse=True)
def _bloquear_red(monkeypatch):
    """Hace fallar cualquier intento de salir a la red."""
    conectar_original = socket.socket.connect

    def conectar_solo_local(sock, address):
        # asyncio en Windows abre sockets locales para su propio event loop.
        if isinstance(address, tuple) and address[0] not in ("127.0.0.1", "::1"):
            raise RuntimeError(f"Un test intentó conectarse a la red: {address}")
        return conectar_original(sock, address)

    def http_bloqueado(self, request):
        raise RuntimeError(f"Un test intentó hacer una petición real: {request.url}")

    async def http_async_bloqueado(self, request):
        http_bloqueado(self, request)

    monkeypatch.setattr(socket.socket, "connect", conectar_solo_local)
    monkeypatch.setattr(httpx.HTTPTransport, "handle_request", http_bloqueado)
    monkeypatch.setattr(
        httpx.AsyncHTTPTransport, "handle_async_request", http_async_bloqueado
    )


@pytest.fixture(autouse=True)
def carpeta_documentos(tmp_path, monkeypatch):
    """Redirige la base de conocimiento a una carpeta temporal."""
    carpeta = tmp_path / "base_conocimiento"
    carpeta.mkdir()
    monkeypatch.setattr(admin_service, "CARPETA_DOCUMENTOS", str(carpeta))
    return carpeta


# ── Doble de la base de datos ──
class FakeResult:
    """Imita las partes de sqlalchemy.Result que usa la API."""

    def __init__(self, value):
        self._value = value

    def scalar_one_or_none(self):
        return self._value

    def scalar(self):
        return self._value

    def scalars(self):
        return self

    def all(self):
        return self._value


class FakeSession:
    """
    Sesión async en memoria.

    Cada llamada a execute() consume, en orden, un valor de `results`.
    """

    def __init__(self):
        self.results = []
        self.added = []
        self.deleted = []
        self.commits = 0
        self.rollbacks = 0
        self.commit_error = None

    def queue(self, *values):
        self.results.extend(values)

    async def execute(self, statement):
        assert self.results, f"Consulta no prevista por el test:\n{statement}"
        value = self.results.pop(0)
        if isinstance(value, Exception):
            raise value
        return FakeResult(value)

    def add(self, obj):
        self.added.append(obj)

    async def delete(self, obj):
        self.deleted.append(obj)

    async def flush(self):
        for obj in self.added:
            self._completar(obj)

    async def refresh(self, obj):
        self._completar(obj)

    async def commit(self):
        if self.commit_error:
            raise self.commit_error
        await self.flush()
        self.commits += 1

    async def rollback(self):
        self.rollbacks += 1

    @staticmethod
    def _completar(obj):
        """Rellena los valores que normalmente genera PostgreSQL."""
        ahora = datetime.now(timezone.utc)
        if getattr(obj, "id", None) is None:
            obj.id = uuid.uuid4()
        for campo in ("created_at", "updated_at"):
            if hasattr(obj, campo) and getattr(obj, campo) is None:
                setattr(obj, campo, ahora)


@pytest.fixture
def db():
    return FakeSession()


@pytest.fixture
def client(db):
    """TestClient sin lifespan (no ejecuta init_db) y con la BD falsa."""

    async def override_get_db():
        yield db

    main.app.dependency_overrides[get_db] = override_get_db
    yield TestClient(main.app)
    main.app.dependency_overrides.clear()


# ── Usuarios y tokens ──
def crear_usuario(role="ESTUDIANTE", email="alumno@mail.pucv.cl"):
    return User(
        id=uuid.uuid4(),
        email=email,
        full_name="Usuario de Prueba",
        avatar_url=None,
        role=role,
        reduced_mobility=False,
        created_at=datetime(2026, 1, 1, tzinfo=timezone.utc),
    )


def crear_token(payload=None, *, secret=None, expira_en=timedelta(hours=1)):
    datos = {"exp": datetime.now(timezone.utc) + expira_en, **(payload or {})}
    return jwt.encode(datos, secret or main.JWT_SECRET, algorithm="HS256")


@pytest.fixture
def usuario():
    return crear_usuario()


@pytest.fixture
def admin():
    return crear_usuario(role="ADMIN", email="admin@mail.pucv.cl")


def _autenticar(user):
    main.app.dependency_overrides[main.get_current_user] = lambda: user
    return user


@pytest.fixture
def como_estudiante(client, usuario):
    return _autenticar(usuario)


@pytest.fixture
def como_admin(client, admin):
    """Sustituye solo la autenticación: require_admin se ejecuta de verdad."""
    return _autenticar(admin)
