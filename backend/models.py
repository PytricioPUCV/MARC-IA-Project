"""
models.py — Entidades ORM del proyecto MARC-IA
───────────────────────────────────────────────
Esquema estrictamente minimalista (Apartado 1.2).
Tirada 3: Se agregan ChatLog y Feedback para observabilidad.
"""

import uuid
from datetime import datetime

from sqlalchemy import Boolean, ForeignKey, String, Text, DateTime, func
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


class ChatLog(Base):
    """
    Registro de cada consulta al chat de MARC-IA.

    Permite analizar patrones de uso, detectar consultas fallidas
    y generar métricas de rendimiento del asistente.
    """

    __tablename__ = "chat_logs"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    user_email: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )
    question: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    answer: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    is_fallback: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
        server_default="false",
    )
    fallback_reason: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )
    retrieved_documents: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        index=True,
    )

    def __repr__(self) -> str:
        fb = " [FALLBACK]" if self.is_fallback else ""
        return f"<ChatLog {self.id}{fb}>"


class Feedback(Base):
    """
    Feedback de usuarios sobre las respuestas del asistente.

    Cada registro representa un 👍 (positive) o 👎 (negative)
    asociado a un par pregunta/respuesta.
    """

    __tablename__ = "feedbacks"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    user_email: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )
    question: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    answer: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    feedback_type: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )
    rating: Mapped[int] = mapped_column(
        default=7,
        nullable=False,
    )
    comment: Mapped[str | None] = mapped_column(
        Text,
        nullable=True,
    )
    session_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("chat_sessions.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    message_id: Mapped[uuid.UUID | None] = mapped_column(
        nullable=True,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        index=True,
    )

    def __repr__(self) -> str:
        emoji = "👍" if self.feedback_type == "positive" else "👎"
        return f"<Feedback {emoji} {self.id}>"


class ChatSession(Base):
    """
    Representa una conversación o sesión de chat del usuario.
    """

    __tablename__ = "chat_sessions"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        default="Nueva conversación",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )

    def __repr__(self) -> str:
        return f"<ChatSession {self.id} - {self.title}>"


class Message(Base):
    """
    Representa un mensaje individual dentro de una sesión de chat.
    """

    __tablename__ = "messages"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("chat_sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    role: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )
    content: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )

    def __repr__(self) -> str:
        return f"<Message {self.role}: {self.id}>"


class Suggestion(Base):
    """
    Sugerencias y reportes de averías enviados por los usuarios.
    """

    __tablename__ = "suggestions"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    user_email: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )
    title: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )
    description: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="Pendiente",
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        index=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )
    validated_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    validated_by: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )
    kb_document_path: Mapped[str | None] = mapped_column(
        String(512),
        nullable=True,
    )
    indexed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    def __repr__(self) -> str:
        return f"<Suggestion {self.id} - {self.status}>"


class PrivacyRequest(Base):
    """
    Solicitud sobre datos personales (acceso, rectificación, cancelación, etc.).

    Va en una tabla propia, separada de las sugerencias, para que ningún flujo
    pueda publicarla en la base de conocimiento ni enviarla a la IA. Puede
    enviarla cualquier persona, con o sin cuenta.
    """

    __tablename__ = "privacy_requests"

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    contact_email: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    # True si se envió con sesión iniciada: el correo es el de la cuenta.
    verified: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    request_type: Mapped[str] = mapped_column(String(30), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, default="pendiente", index=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), index=True
    )
    resolved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    resolved_by: Mapped[str | None] = mapped_column(String(255), nullable=True)

    def __repr__(self) -> str:
        return f"<PrivacyRequest {self.id} [{self.request_type}] - {self.status}>"


class QuotationRequest(Base):
    """
    Solicitud de cotización comercial de MARC-IA.

    Registra el plan seleccionado, datos de contacto del solicitante,
    estado del pago (vía Mercado Pago) y estado de seguimiento
    para que el equipo de MARC-IA contacte al cliente.
    """

    __tablename__ = "quotation_requests"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    plan_name: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )
    payment_status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="pendiente",
    )
    request_status: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        default="pendiente",
    )
    flow_token: Mapped[str | None] = mapped_column(
        String(255), index=True, nullable=True
    )
    
    flow_order: Mapped[str | None] = mapped_column(
        String(255), index=True, nullable=True
    )
    contact_name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    contact_email: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    contact_institution: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )
    contact_phone: Mapped[str | None] = mapped_column(
        String(50),
        nullable=True,
    )
    amount: Mapped[int] = mapped_column(
        nullable=False,
        default=1000,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        index=True,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        onupdate=func.now(),
    )
    contacted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    contacted_by: Mapped[str | None] = mapped_column(
        String(255),
        nullable=True,
    )

    def __repr__(self) -> str:
        return f"<QuotationRequest {self.id} [{self.plan_name}] - {self.request_status}>"


class InstitutionNotification(Base):
    """
    Representa una alerta o notificación institucional.
    Segmentada por el dominio del correo del administrador emisor.
    """
    __tablename__ = "institution_notifications"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    sender_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    sender_email: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    domain: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
        index=True,
    )
    title: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    content: Mapped[str] = mapped_column(
        Text,
        nullable=False,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        index=True,
    )

    def __repr__(self) -> str:
        return f"<InstitutionNotification {self.id} - {self.title[:30]}>"


class UserNotificationStatus(Base):
    """
    Registra si un usuario ha leído una notificación.
    """
    __tablename__ = "user_notification_statuses"

    id: Mapped[uuid.UUID] = mapped_column(
        primary_key=True,
        default=uuid.uuid4,
    )
    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    notification_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("institution_notifications.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    is_read: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
    )
    read_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
    )

    def __repr__(self) -> str:
        return f"<UserNotificationStatus User:{self.user_id} Notif:{self.notification_id}>"

