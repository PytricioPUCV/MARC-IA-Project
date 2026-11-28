"""account_service.py — Eliminación de una cuenta y de sus datos asociados."""

from sqlalchemy import delete, or_, update
from sqlalchemy.ext.asyncio import AsyncSession

from models import (
    ChatLog,
    Feedback,
    PrivacyRequest,
    QuotationRequest,
    Suggestion,
    User,
)


async def eliminar_cuenta(db: AsyncSession, user: User) -> None:
    """
    Borra al usuario y todo lo que quede asociado a su correo. No hace commit.

    - Conversaciones y estados de notificaciones: los borra la base de datos en
      cascada al eliminar al usuario.
    - Registro de consultas, calificaciones y sugerencias: se eliminan.
    - Sugerencias aprobadas: su texto ya es parte de la base de conocimiento,
      así que se conservan sin identificar a quien las envió.
    - Si era administrador, se quita su correo de lo que validó, contactó o
      resolvió.
    - Las solicitudes de privacidad se conservan para poder responderlas; la
      base de datos las desvincula de la cuenta.
    """

    def del_usuario(modelo):
        # También por correo: cubre registros que ya no tengan el user_id.
        return or_(modelo.user_id == user.id, modelo.user_email == user.email)

    await db.execute(delete(Feedback).where(del_usuario(Feedback)))
    await db.execute(delete(ChatLog).where(del_usuario(ChatLog)))
    await db.execute(
        delete(Suggestion).where(del_usuario(Suggestion), Suggestion.status != "Aprobada")
    )
    await db.execute(
        update(Suggestion)
        .where(del_usuario(Suggestion))
        .values(user_id=None, user_email=None)
    )
    await db.execute(
        update(Suggestion)
        .where(Suggestion.validated_by == user.email)
        .values(validated_by=None)
    )
    await db.execute(
        update(QuotationRequest)
        .where(QuotationRequest.contacted_by == user.email)
        .values(contacted_by=None)
    )
    await db.execute(
        update(PrivacyRequest)
        .where(PrivacyRequest.resolved_by == user.email)
        .values(resolved_by=None)
    )
    await db.delete(user)
