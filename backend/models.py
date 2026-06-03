"""
models.py — Entidades ORM del proyecto MARC-IA
───────────────────────────────────────────────
Esquema estrictamente minimalista (Apartado 1.2).
"""

import uuid
from datetime import datetime

from sqlalchemy import Boolean, String, DateTime, func
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


class User(Base):
    """
    Representa a un estudiante o administrador autenticado vía Google OAuth.

    Campos:
        id                UUID autogenerado (PK).
        email             Correo institucional @mail.pucv.cl (unique index).
        full_name         Nombre completo provisto por Google.
        avatar_url        URL de la foto de perfil de Google (nullable).
        role              Rol de acceso — default "ESTUDIANTE".
        reduced_mobility  Preferencia de accesibilidad (default False).
        created_at        Timestamp de primer registro (autogenerado por BD).
    """

    __tablename__ = "users"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
        index=True,
    )
    full_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    avatar_url: Mapped[str | None] = mapped_column(
        String(512),
        nullable=True,
    )
    role: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="ESTUDIANTE",
    )
    reduced_mobility: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="false",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )

    def __repr__(self) -> str:
        return f"<User {self.email} [{self.role}]>"
