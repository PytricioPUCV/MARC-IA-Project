"""
quotation_schemas.py — Schemas Pydantic para el módulo de Cotización
─────────────────────────────────────────────────────────────────────
Validación de entrada/salida para los endpoints de cotización.
"""

from typing import Literal

from pydantic import BaseModel, Field, EmailStr

# Estados de seguimiento que puede tener una solicitud de cotización.
EstadoCotizacion = Literal["pendiente", "pagada", "contactada", "cancelada"]


class QuotationCreateRequest(BaseModel):
    """Datos requeridos para crear una solicitud de cotización."""
    plan_name: str = Field(
        ...,
        pattern="^(pequeño|mediano|alto)$",
        description="Nombre del plan: pequeño, mediano o alto",
    )
    contact_name: str = Field(
        ..., min_length=2, max_length=255,
        description="Nombre completo del solicitante",
    )
    contact_email: EmailStr = Field(
        ..., min_length=5, max_length=255,
        description="Email de contacto del solicitante",
    )
    contact_institution: str | None = Field(
        None, max_length=255,
        description="Nombre de la institución (opcional)",
    )
    contact_phone: str | None = Field(
        None, max_length=50,
        description="Teléfono de contacto (opcional)",
    )
