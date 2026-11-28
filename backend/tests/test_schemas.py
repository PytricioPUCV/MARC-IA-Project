"""Validación de los schemas Pydantic."""

import uuid
from datetime import datetime, timezone
from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from admin_schemas import (
    DocumentDetail,
    DocumentListItem,
    DocumentResponse,
    DocumentUpdate,
    ReindexResponse,
)
from quotation_schemas import QuotationCreateRequest
from suggestion_schemas import (
    SuggestionCreate,
    SuggestionResponse,
    SuggestionUpdateStatus,
)

COTIZACION_VALIDA = {
    "plan_name": "mediano",
    "contact_name": "Ana Pérez",
    "contact_email": "ana@institucion.cl",
}


# ── admin_schemas ──
def test_document_list_item_valido():
    item = DocumentListItem(
        filename="a.md",
        path="cat/a.md",
        category="cat",
        size=10,
        last_modified="2026-01-01T00:00:00",
    )
    assert item.size == 10


def test_document_list_item_rechaza_tamano_no_numerico():
    with pytest.raises(ValidationError):
        DocumentListItem(
            filename="a.md", path="a.md", category="General",
            size="grande", last_modified="2026-01-01T00:00:00",
        )


def test_document_detail_exige_contenido():
    with pytest.raises(ValidationError):
        DocumentDetail(filename="a.md", path="a.md", category="General")


def test_document_update_rechaza_contenido_vacio():
    with pytest.raises(ValidationError):
        DocumentUpdate(content="")


def test_document_update_acepta_contenido():
    assert DocumentUpdate(content="# Título").content == "# Título"


def test_respuestas_admin_tienen_valores_por_defecto():
    doc = DocumentResponse(message="ok")
    assert (doc.filename, doc.path) == ("", "")
    reindex = ReindexResponse(message="ok")
    assert (reindex.documents_count, reindex.fragments_count) == (0, 0)


# ── quotation_schemas ──
@pytest.mark.parametrize("plan", ["pequeño", "mediano", "alto"])
def test_cotizacion_acepta_los_planes_definidos(plan):
    data = {**COTIZACION_VALIDA, "plan_name": plan}
    assert QuotationCreateRequest(**data).plan_name == plan


@pytest.mark.parametrize("plan", ["", "pequeno", "ALTO", "premium", "alto "])
def test_cotizacion_rechaza_planes_desconocidos(plan):
    with pytest.raises(ValidationError):
        QuotationCreateRequest(**{**COTIZACION_VALIDA, "plan_name": plan})


def test_cotizacion_campos_opcionales_son_none():
    cotizacion = QuotationCreateRequest(**COTIZACION_VALIDA)
    assert cotizacion.contact_institution is None
    assert cotizacion.contact_phone is None


@pytest.mark.parametrize("campo", ["plan_name", "contact_name", "contact_email"])
def test_cotizacion_campos_obligatorios(campo):
    data = {k: v for k, v in COTIZACION_VALIDA.items() if k != campo}
    with pytest.raises(ValidationError):
        QuotationCreateRequest(**data)


@pytest.mark.parametrize(
    "campo, valor",
    [
        ("contact_name", "A"),
        ("contact_name", "a" * 256),
        ("contact_email", "a@b"),
        ("contact_email", "a" * 256),
        ("contact_institution", "a" * 256),
        ("contact_phone", "1" * 51),
    ],
)
def test_cotizacion_respeta_limites_de_longitud(campo, valor):
    with pytest.raises(ValidationError):
        QuotationCreateRequest(**{**COTIZACION_VALIDA, campo: valor})


@pytest.mark.parametrize(
    "email",
    ["esto-no-es-un-correo", "ana@", "@institucion.cl", "ana@sinpunto",
     "ana perez@institucion.cl"],
)
def test_cotizacion_rechaza_email_con_formato_invalido(email):
    data = {**COTIZACION_VALIDA, "contact_email": email}
    with pytest.raises(ValidationError):
        QuotationCreateRequest(**data)


# ── suggestion_schemas ──
def test_sugerencia_acepta_los_limites_exactos():
    sugerencia = SuggestionCreate(title="t" * 50, description="d" * 300)
    assert len(sugerencia.title) == 50
    assert len(sugerencia.description) == 300


@pytest.mark.parametrize(
    "titulo, descripcion",
    [
        ("", "descripción"),
        ("título", ""),
        ("t" * 51, "descripción"),
        ("título", "d" * 301),
    ],
)
def test_sugerencia_rechaza_longitudes_invalidas(titulo, descripcion):
    with pytest.raises(ValidationError):
        SuggestionCreate(title=titulo, description=descripcion)


def test_sugerencia_response_se_construye_desde_un_objeto_orm():
    ahora = datetime.now(timezone.utc)
    registro = SimpleNamespace(
        id=uuid.uuid4(), title="Luz", description="Foco quemado",
        status="Pendiente", user_email=None, created_at=ahora,
        updated_at=ahora, validated_at=None, validated_by=None,
    )
    respuesta = SuggestionResponse.model_validate(registro)
    assert respuesta.id == registro.id
    assert respuesta.validated_at is None


def test_sugerencia_update_status_exige_estado():
    with pytest.raises(ValidationError):
        SuggestionUpdateStatus()
