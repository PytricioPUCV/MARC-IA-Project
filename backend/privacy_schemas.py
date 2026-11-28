"""privacy_schemas.py — Solicitudes de privacidad (derechos sobre datos personales)."""

from typing import Annotated, Literal

from pydantic import BaseModel, EmailStr, Field, StringConstraints

TipoSolicitud = Literal[
    "acceso", "rectificacion", "cancelacion", "oposicion", "portabilidad", "otra"
]
EstadoSolicitud = Literal["pendiente", "resuelta"]

Descripcion = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=10, max_length=5000)
]


class PrivacyRequestCreate(BaseModel):
    """Formulario público. Con sesión iniciada se usa el correo de la cuenta."""

    contact_email: EmailStr = Field(..., max_length=255)
    request_type: TipoSolicitud
    description: Descripcion
    # Campo trampa: las personas no lo ven; si viene lleno, es un envío automático.
    website: str = Field("", max_length=200)
