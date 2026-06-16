"""

Indexador de la base de conocimiento PUCV

Recorre recursivamente todos los .md dentro de 'Marc-IA Base de Conocimiento'
y los indexa en ChromaDB, usando la estructura de carpetas como contexto.
"""

import os
import sys
import glob
sys.stdout.reconfigure(encoding='utf-8')

import warnings
warnings.filterwarnings('ignore')

from scripts.procesar_chromadb import ProcesadorChromaDB

# ============================================================
# CONFIGURACION
# ============================================================
CARPETA_BASE = 'documentos/Marc-IA Base de Conocimiento'


def extraer_categoria(ruta_relativa: str) -> str:
    """Extrae la categoria/tema de la estructura de carpetas"""
    partes = ruta_relativa.split(os.sep)
    # Ignorar el nombre del archivo, tomar solo las carpetas
    categorias = [p for p in partes[:-1] if p]  # ultimo es el archivo
    return ' > '.join(categorias)


def leer_markdown(ruta_archivo: str) -> str:
    """Lee un archivo .MD manejando distintas codificaciones"""
    # Intentar con UTF-8 primero
    for encoding in ['utf-8', 'utf-8-sig', 'latin-1', 'cp1252']:
        try:
            with open(ruta_archivo, 'r', encoding=encoding) as f:
                contenido = f.read()
            return contenido
        except (UnicodeDecodeError, UnicodeError):
            continue
    
    # Ultimo recurso: leer con ignore
    with open(ruta_archivo, 'r', encoding='utf-8', errors='ignore') as f:
        return f.read()


def main():
    print('='*60)
    print('INDEXADOR DE BASE DE CONOCIMIENTO')
    print('='*60)
    
    # 1. Verificar que la carpeta existe
    if not os.path.exists(CARPETA_BASE):
        print(f'ERROR: No se encuentra la carpeta: {CARPETA_BASE}')
        sys.exit(1)
    
    # 2. Buscar todos los archivos .md recursivamente
    patron = os.path.join(CARPETA_BASE, '**/*.md')
    archivos_md = glob.glob(patron, recursive=True)
    
    if not archivos_md:
        print(f'No se encontraron archivos .md en {CARPETA_BASE}')
        sys.exit(1)
    
    print(f'\nEncontrados {len(archivos_md)} archivos .md')
    print('='*60)
    
    # Mostrar estructura de carpetas encontrada
    carpetas_unicas = set()
    for md in archivos_md:
        ruta_rel = os.path.relpath(md, CARPETA_BASE)
        categoria = extraer_categoria(ruta_rel)
        carpetas_unicas.add(categoria)
    
    print('\nCategorias encontradas:')
    for cat in sorted(carpetas_unicas):
        print(f'  - {cat}')
    print()
    
    # 3. Inicializar procesador y limpiar base existente
    print('Inicializando ChromaDB...')
    procesador = ProcesadorChromaDB()
    
    # Limpiar base anterior
    count_anterior = procesador.coleccion.count()
    if count_anterior > 0:
        print(f'  Base existente: {count_anterior} fragmentos (se sobrescribiran)')
        # Eliminar todos los documentos anteriores
        ids_viejos = procesador.coleccion.get()['ids']
        if ids_viejos:
            procesador.coleccion.delete(ids=ids_viejos)
            print('  Base limpiada')
    
    # 4. Indexar cada archivo .md
    total_fragmentos = 0
    exitos = 0
    errores = 0
    
    for md_path in sorted(archivos_md):
        try:
            ruta_rel = os.path.relpath(md_path, CARPETA_BASE)
            categoria = extraer_categoria(ruta_rel)
            nombre_archivo = os.path.basename(md_path).replace('.md', '')
            
            # Crear un titulo descriptivo con la ruta
            titulo = f'{categoria} > {nombre_archivo}' if categoria else nombre_archivo
            
            print(f'  [{exitos+errores+1}/{len(archivos_md)}] {nombre_archivo[:50]}...', end=' ')
            
            # Leer el contenido
            contenido = leer_markdown(md_path)
            
            if not contenido.strip():
                print('(vacio, saltando)')
                continue
            
            # Agregar metadata de categoria al contenido para mejor contexto
            contenido_con_contexto = f'[Categoria: {categoria}]\\n\\n{contenido}' if categoria else contenido
            
            # Indexar
            procesador.agregar_documento(titulo, contenido_con_contexto)
            
            # Contar fragmentos de este documento
            # No podemos contar directamente, pero sabemos que funciona si no hay error
            exitos += 1
            print('OK')
            
        except Exception as e:
            errores += 1
            print(f'ERROR: {e}')
            continue
    
    # 5. Mostrar resumen
    print('\\n' + '='*60)
    print('RESUMEN FINAL')
    print('='*60)
    print(f'  Archivos procesados: {exitos}')
    print(f'  Archivos con error: {errores}')
    print(f'  Total fragmentos en base: {procesador.coleccion.count()}')
    
    # 6. Mostrar documentos indexados (primeros 10)
    print('\\nDocumentos indexados (primeros 10):')
    todos = procesador.coleccion.get()
    metadatas_vistos = set()
    for meta in todos['metadatas']:
        titulo_doc = meta['titulo']
        if titulo_doc not in metadatas_vistos:
            metadatas_vistos.add(titulo_doc)
            if len(metadatas_vistos) <= 10:
                print(f'  - {titulo_doc[:70]}')
    
    if len(metadatas_vistos) > 10:
        print(f'  ... y {len(metadatas_vistos) - 10} mas')
    
    print('\\nIndexacion completada!')


if __name__ == '__main__':
    main()
