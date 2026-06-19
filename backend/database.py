"""
database.py — Conexión async a PostgreSQL con SQLAlchemy 2.x
─────────────────────────────────────────────────────────────
Motor async con asyncpg
Fábrica de sesiones inyectable vía Depends(get_db)
init_db() crea las tablas al arrancar la app
"""

import os

from dotenv import find_dotenv, load_dotenv
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase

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

DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise RuntimeError(
        "Variable DATABASE_URL no definida. "
        "Asegúrate de tener un archivo backend/.env con la conexión a PostgreSQL. "
        "Consulta .env.example como referencia."
    )

engine = create_async_engine(
    DATABASE_URL,
    echo=False,          # True para debug SQL en consola
    pool_size=5,
    max_overflow=10,
)

async_session = async_sessionmaker(
    engine,
    class_=AsyncSession,
    expire_on_commit=False,
)


class Base(DeclarativeBase):
    """Clase base declarativa para todos los modelos ORM."""
    pass


async def get_db():
    """Dependency de FastAPI — provee una sesión async por request."""
    async with async_session() as session:
        try:
            yield session
        finally:
            await session.close()


async def init_db():
    """Crea todas las tablas definidas en Base.metadata (idempotente).

    El import de `models` garantiza que las clases ORM se registren
    en Base.metadata antes de ejecutar create_all.
    """
    import models  # noqa: F401 — registra User en Base.metadata

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
