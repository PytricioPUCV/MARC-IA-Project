from datetime import datetime
from pydantic import BaseModel, Field
import uuid

class SuggestionCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=50, description="Título de la sugerencia o reporte")
    description: str = Field(..., min_length=1, max_length=300, description="Descripción detallada")

class SuggestionResponse(BaseModel):
    id: uuid.UUID
    title: str
    description: str
    status: str
    user_email: str | None
    created_at: datetime
    updated_at: datetime
    validated_at: datetime | None = None
    validated_by: str | None = None

    class Config:
        from_attributes = True

class SuggestionUpdateStatus(BaseModel):
    status: str = Field(..., description="Nuevo estado de la sugerencia (ej. Aprobada)")
