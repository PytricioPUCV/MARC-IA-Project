"""admin_schemas.py - Schemas Pydantic para el panel de administracion"""

from pydantic import BaseModel, Field


class DocumentListItem(BaseModel):
    """Documento en la lista (vista resumida)."""
    filename: str
    path: str
    category: str
    size: int
    last_modified: str


class DocumentDetail(BaseModel):
    """Documento con contenido completo."""
    filename: str
    path: str
    category: str
    content: str


class DocumentUpdate(BaseModel):
    """Schema para actualizar contenido."""
    content: str = Field(..., min_length=1)


class DocumentResponse(BaseModel):
    """Respuesta para operaciones CRUD."""
    message: str
    filename: str = ""
    path: str = ""


class ReindexResponse(BaseModel):
    """Respuesta para re-indexacion de ChromaDB."""
    message: str
    documents_count: int = 0
    fragments_count: int = 0
