"""admin_service.py - Servicio de administracion de documentos"""
import os
import sys
import glob
import time
import warnings
warnings.filterwarnings('ignore')

_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)

CARPETA_DOCUMENTOS = os.path.join(
    _PROJECT_ROOT,
    'documentos',
    'Marc-IA Base de Conocimiento'
)


def _validar_ruta_segura(ruta_relativa):
    if '..' in ruta_relativa.split(os.sep):
        raise ValueError(f'Ruta insegura: contiene ".." - {ruta_relativa}')
    ruta_normalizada = os.path.normpath(ruta_relativa)
    ruta_absoluta = os.path.normpath(
        os.path.join(CARPETA_DOCUMENTOS, ruta_normalizada)
    )
    base_norm = os.path.normpath(CARPETA_DOCUMENTOS)
    if not ruta_absoluta.startswith(base_norm + os.sep):
        if ruta_absoluta != base_norm:
            raise ValueError(f'Ruta fuera de la carpeta base: {ruta_relativa}')
    if not ruta_normalizada.lower().endswith('.md'):
        raise ValueError(f'Solo se permiten archivos .md: {ruta_relativa}')
    return ruta_absoluta


def _extraer_categoria(ruta_relativa):
    partes = ruta_relativa.replace('\\', '/').split('/')
    categorias = [p for p in partes[:-1] if p]
    return ' > '.join(categorias) if categorias else 'General'


def _leer_archivo_seguro(ruta_absoluta):
    for encoding in ['utf-8', 'utf-8-sig', 'latin-1', 'cp1252']:
        try:
            with open(ruta_absoluta, 'r', encoding=encoding) as f:
                return f.read()
        except (UnicodeDecodeError, UnicodeError):
            continue
    with open(ruta_absoluta, 'r', encoding='utf-8', errors='ignore') as f:
        return f.read()


def listar_documentos():
    if not os.path.exists(CARPETA_DOCUMENTOS):
        return []
    patron = os.path.join(CARPETA_DOCUMENTOS, '**/*.md')
    archivos = glob.glob(patron, recursive=True)
    documentos = []
    for ruta_abs in sorted(archivos):
        ruta_rel = os.path.relpath(ruta_abs, CARPETA_DOCUMENTOS)
        stats = os.stat(ruta_abs)
        documentos.append({
            'filename': os.path.basename(ruta_abs),
            'path': ruta_rel,
            'category': _extraer_categoria(ruta_rel),
            'size': stats.st_size,
            'last_modified': time.strftime(
                '%Y-%m-%dT%H:%M:%S', time.localtime(stats.st_mtime)
            ),
        })
    return documentos


def leer_documento(ruta_relativa):
    ruta_abs = _validar_ruta_segura(ruta_relativa)
    if not os.path.exists(ruta_abs):
        raise FileNotFoundError(f'Documento no encontrado: {ruta_relativa}')
    if not os.path.isfile(ruta_abs):
        raise ValueError(f'No es un archivo: {ruta_relativa}')
    contenido = _leer_archivo_seguro(ruta_abs)
    return {
        'filename': os.path.basename(ruta_abs),
        'path': ruta_relativa.replace('\\', '/'),
        'category': _extraer_categoria(ruta_relativa),
        'content': contenido,
    }


def escribir_documento(ruta_relativa, contenido, solo_crear=False,
                       solo_actualizar=False):
    ruta_abs = _validar_ruta_segura(ruta_relativa)
    if solo_crear and os.path.exists(ruta_abs):
        raise FileExistsError(f'El documento ya existe: {ruta_relativa}')
    if solo_actualizar and not os.path.isfile(ruta_abs):
        raise FileNotFoundError(f'Documento no encontrado: {ruta_relativa}')
    os.makedirs(os.path.dirname(ruta_abs), exist_ok=True)
    with open(ruta_abs, 'w', encoding='utf-8') as f:
        f.write(contenido)
    return {
        'message': 'Documento guardado exitosamente',
        'filename': os.path.basename(ruta_abs),
        'path': ruta_relativa.replace('\\', '/'),
    }


def eliminar_documento(ruta_relativa):
    ruta_abs = _validar_ruta_segura(ruta_relativa)
    if not os.path.exists(ruta_abs):
        raise FileNotFoundError(f'Documento no encontrado: {ruta_relativa}')
    if not os.path.isfile(ruta_abs):
        raise ValueError(f'No es un archivo: {ruta_relativa}')
    os.remove(ruta_abs)
    try:
        dir_padre = os.path.dirname(ruta_abs)
        if dir_padre != CARPETA_DOCUMENTOS and not os.listdir(dir_padre):
            os.rmdir(dir_padre)
    except OSError:
        pass
    return {
        'message': 'Documento eliminado exitosamente',
        'filename': os.path.basename(ruta_abs),
        'path': ruta_relativa.replace('\\', '/'),
    }


def reindexar_chromadb():
    from scripts.procesar_chromadb import ProcesadorChromaDB
    if not os.path.exists(CARPETA_DOCUMENTOS):
        raise FileNotFoundError(
            f'No se encuentra la carpeta de documentos: {CARPETA_DOCUMENTOS}'
        )
    patron = os.path.join(CARPETA_DOCUMENTOS, '**/*.md')
    archivos_md = glob.glob(patron, recursive=True)
    if not archivos_md:
        return {
            'message': 'No se encontraron archivos .md para indexar',
            'documents_count': 0,
            'fragments_count': 0,
        }
    procesador = ProcesadorChromaDB()
    ids_viejos = procesador.coleccion.get()['ids']
    if ids_viejos:
        procesador.coleccion.delete(ids=ids_viejos)
    exitos = 0
    for md_path in sorted(archivos_md):
        try:
            ruta_rel = os.path.relpath(md_path, CARPETA_DOCUMENTOS)
            categoria = _extraer_categoria(ruta_rel)
            nombre_archivo = os.path.basename(md_path).replace('.md', '')
            titulo = f'{categoria} > {nombre_archivo}' if categoria else nombre_archivo
            contenido = _leer_archivo_seguro(md_path)
            if not contenido.strip():
                continue
            contenido_con_contexto = (
                f'[Categoria: {categoria}]\\n\\n{contenido}'
                if categoria else contenido
            )
            procesador.agregar_documento(titulo, contenido_con_contexto)
            exitos += 1
        except Exception:
            continue
    total_fragmentos = procesador.coleccion.count()
    return {
        'message': f'Re-indexacion completada: {exitos} documentos procesados',
        'documents_count': exitos,
        'fragments_count': total_fragmentos,
    }
