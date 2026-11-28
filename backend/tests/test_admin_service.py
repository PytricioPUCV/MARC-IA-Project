"""Lógica de admin_service sobre una carpeta temporal y un ChromaDB falso."""

import os
import sys
from types import ModuleType

import pytest

import admin_service


# ── Validación de rutas ──
def test_ruta_valida_queda_dentro_de_la_base(carpeta_documentos):
    ruta = admin_service._validar_ruta_segura("categoria/doc.md")
    assert ruta == os.path.join(str(carpeta_documentos), "categoria", "doc.md")


def test_extension_md_no_distingue_mayusculas():
    assert admin_service._validar_ruta_segura("DOC.MD").endswith("DOC.MD")


@pytest.mark.parametrize(
    "ruta",
    [
        "../fuera.md",
        "categoria/../../fuera.md",
        os.path.join("..", "..", "fuera.md"),
        os.path.abspath(os.sep + "fuera.md"),
        # Carpeta hermana que comparte prefijo con la base.
        "../base_conocimiento_copia/doc.md",
    ],
)
def test_rechaza_path_traversal(ruta):
    with pytest.raises(ValueError):
        admin_service._validar_ruta_segura(ruta)


@pytest.mark.parametrize("ruta", ["script.py", "doc.md.exe", "sin_extension", ""])
def test_rechaza_archivos_que_no_son_markdown(ruta):
    with pytest.raises(ValueError):
        admin_service._validar_ruta_segura(ruta)


@pytest.mark.parametrize(
    "ruta, esperado",
    [
        ("doc.md", "General"),
        ("Becas/doc.md", "Becas"),
        ("A/B/doc.md", "A > B"),
        ("A\\B\\doc.md", "A > B"),
    ],
)
def test_extraer_categoria(ruta, esperado):
    assert admin_service._extraer_categoria(ruta) == esperado


# ── Lectura ──
@pytest.mark.parametrize("encoding", ["utf-8", "latin-1"])
def test_leer_archivo_soporta_distintas_codificaciones(tmp_path, encoding):
    archivo = tmp_path / "doc.md"
    archivo.write_bytes("Información académica".encode(encoding))
    assert admin_service._leer_archivo_seguro(str(archivo)) == "Información académica"


# ── CRUD ──
def test_listar_documentos_vacio_si_no_existe_la_carpeta(monkeypatch, tmp_path):
    monkeypatch.setattr(admin_service, "CARPETA_DOCUMENTOS", str(tmp_path / "no"))
    assert admin_service.listar_documentos() == []


def test_listar_solo_incluye_markdown(carpeta_documentos):
    (carpeta_documentos / "sub").mkdir()
    (carpeta_documentos / "sub" / "b.md").write_text("bb", encoding="utf-8")
    (carpeta_documentos / "a.md").write_text("a", encoding="utf-8")
    (carpeta_documentos / "ignorar.txt").write_text("x", encoding="utf-8")

    documentos = admin_service.listar_documentos()

    assert [d["filename"] for d in documentos] == ["a.md", "b.md"]
    assert [d["category"] for d in documentos] == ["General", "sub"]
    assert [d["size"] for d in documentos] == [1, 2]


def test_escribir_y_leer_documento():
    admin_service.escribir_documento("nueva/doc.md", "# Hola")
    documento = admin_service.leer_documento("nueva/doc.md")
    assert documento == {
        "filename": "doc.md",
        "path": "nueva/doc.md",
        "category": "nueva",
        "content": "# Hola",
    }


def test_solo_crear_no_sobrescribe():
    admin_service.escribir_documento("doc.md", "original", solo_crear=True)
    with pytest.raises(FileExistsError):
        admin_service.escribir_documento("doc.md", "nuevo", solo_crear=True)
    assert admin_service.leer_documento("doc.md")["content"] == "original"


def test_leer_documento_inexistente():
    with pytest.raises(FileNotFoundError):
        admin_service.leer_documento("no_existe.md")


def test_leer_una_carpeta_con_nombre_md_es_invalido(carpeta_documentos):
    (carpeta_documentos / "carpeta.md").mkdir()
    with pytest.raises(ValueError):
        admin_service.leer_documento("carpeta.md")


def test_eliminar_documento_borra_la_carpeta_vacia(carpeta_documentos):
    admin_service.escribir_documento("temp/doc.md", "x")
    admin_service.eliminar_documento("temp/doc.md")
    assert not (carpeta_documentos / "temp").exists()
    assert carpeta_documentos.exists()


def test_eliminar_documento_conserva_carpeta_con_otros_archivos(carpeta_documentos):
    admin_service.escribir_documento("temp/uno.md", "1")
    admin_service.escribir_documento("temp/dos.md", "2")
    admin_service.eliminar_documento("temp/uno.md")
    assert (carpeta_documentos / "temp" / "dos.md").exists()


def test_eliminar_documento_inexistente():
    with pytest.raises(FileNotFoundError):
        admin_service.eliminar_documento("no_existe.md")


# ── Re-indexación ──
class ColeccionFalsa:
    def __init__(self):
        self.ids = ["viejo-1", "viejo-2"]
        self.eliminados = []

    def get(self):
        return {"ids": list(self.ids)}

    def delete(self, ids):
        self.eliminados.extend(ids)
        self.ids = [i for i in self.ids if i not in ids]

    def count(self):
        return len(self.ids)


@pytest.fixture
def chroma_falso(monkeypatch):
    """Reemplaza el módulo que cargaría ChromaDB y el modelo de embeddings."""

    class ProcesadorFalso:
        instancias = []

        def __init__(self):
            self.coleccion = ColeccionFalsa()
            self.documentos = []
            ProcesadorFalso.instancias.append(self)

        def agregar_documento(self, titulo, contenido):
            if "explota" in contenido:
                raise RuntimeError("fallo simulado")
            self.documentos.append((titulo, contenido))
            self.coleccion.ids.append(titulo)

    modulo = ModuleType("scripts.procesar_chromadb")
    modulo.ProcesadorChromaDB = ProcesadorFalso
    monkeypatch.setitem(sys.modules, "scripts.procesar_chromadb", modulo)
    return ProcesadorFalso


def test_reindexar_sin_documentos_no_toca_chroma(chroma_falso):
    resultado = admin_service.reindexar_chromadb()
    assert resultado["documents_count"] == 0
    assert chroma_falso.instancias == []


def test_reindexar_reemplaza_fragmentos_antiguos(chroma_falso, carpeta_documentos):
    admin_service.escribir_documento("Becas/beca.md", "Contenido de becas")
    (carpeta_documentos / "vacio.md").write_text("   ", encoding="utf-8")

    resultado = admin_service.reindexar_chromadb()

    procesador = chroma_falso.instancias[0]
    assert procesador.coleccion.eliminados == ["viejo-1", "viejo-2"]
    assert resultado["documents_count"] == 1
    assert resultado["fragments_count"] == 1
    titulo, contenido = procesador.documentos[0]
    assert titulo == "Becas > beca"
    assert contenido.startswith("[Categoria: Becas]")
    assert contenido.endswith("Contenido de becas")


def test_reindexar_continua_si_un_documento_falla(chroma_falso):
    admin_service.escribir_documento("a.md", "explota")
    admin_service.escribir_documento("b.md", "correcto")
    assert admin_service.reindexar_chromadb()["documents_count"] == 1


def test_reindexar_falla_si_no_existe_la_carpeta(chroma_falso, monkeypatch, tmp_path):
    monkeypatch.setattr(admin_service, "CARPETA_DOCUMENTOS", str(tmp_path / "no"))
    with pytest.raises(FileNotFoundError):
        admin_service.reindexar_chromadb()


@pytest.mark.xfail(
    strict=True,
    reason="BUG: el encabezado usa '\\\\n\\\\n' (texto literal) en vez de saltos de línea",
)
def test_reindexar_separa_la_categoria_con_saltos_de_linea(chroma_falso):
    admin_service.escribir_documento("Becas/beca.md", "Contenido")
    admin_service.reindexar_chromadb()
    _, contenido = chroma_falso.instancias[0].documentos[0]
    assert contenido == "[Categoria: Becas]\n\nContenido"
