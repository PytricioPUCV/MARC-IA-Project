
import os
import sys
import glob
import json
import time
sys.stdout.reconfigure(encoding="utf-8")
import warnings
warnings.filterwarnings("ignore")
from procesar_chromadb import ProcesadorChromaDB

CARPETA_BASE = "documentos/Marc-IA Base de Conocimiento"
ARCHIVO_PROGRESO = "progreso_indexacion.json"

def extraer_categoria(ruta_relativa):
    partes = ruta_relativa.split(os.sep)
    categorias = [p for p in partes[:-1] if p]
    return " > ".join(categorias)

def leer_markdown(ruta):
    for enc in ["utf-8", "utf-8-sig", "latin-1", "cp1252"]:
        try:
            with open(ruta, "r", encoding=enc) as f:
                return f.read()
        except:
            continue
    with open(ruta, "r", encoding="utf-8", errors="ignore") as f:
        return f.read()

def cargar_progreso():
    if os.path.exists(ARCHIVO_PROGRESO):
        with open(ARCHIVO_PROGRESO, "r", encoding="utf-8") as f:
            return json.load(f)
    return {"completados": 0, "total": 0, "hechos": []}

def guardar_progreso(p):
    with open(ARCHIVO_PROGRESO, "w", encoding="utf-8") as f:
        json.dump(p, f, indent=2, ensure_ascii=False)

def main():
    progreso = cargar_progreso()
    patron = os.path.join(CARPETA_BASE, "**/*.md")
    todos_md = sorted(glob.glob(patron, recursive=True))
    
    if progreso["total"] == 0:
        progreso["total"] = len(todos_md)
        guardar_progreso(progreso)
    
    procesador = ProcesadorChromaDB()
    
    pendientes = []
    for md_path in todos_md:
        ruta_rel = os.path.relpath(md_path, CARPETA_BASE)
        cat = extraer_categoria(ruta_rel)
        nombre = os.path.basename(md_path).replace(".md", "")
        titulo = cat + " > " + nombre if cat else nombre
        if titulo not in progreso.get("hechos", []):
            pendientes.append((md_path, titulo, cat))
    
    if not pendientes:
        print("TODO INDEXADO!")
        print(f"Fragmentos totales: {procesador.coleccion.count()}")
        if os.path.exists(ARCHIVO_PROGRESO):
            os.remove(ARCHIVO_PROGRESO)
        return
    
    print(f"Pendientes: {len(pendientes)}")
    print("Procesando lote de 3...")
    print("=" * 40)
    
    for md_path, titulo, cat in pendientes[:3]:
        try:
            contenido = leer_markdown(md_path)
            if not contenido.strip():
                print("  [vacio] " + os.path.basename(md_path)[:50])
                continue
            
            ctx = cat + "\n\n" + contenido if cat else contenido
            procesador.agregar_documento(titulo, ctx)
            
            progreso.setdefault("hechos", []).append(titulo)
            progreso["completados"] = len(progreso["hechos"])
            guardar_progreso(progreso)
            
            print(f"  [OK] {os.path.basename(md_path)[:60]}")
            time.sleep(1.5)
        except Exception as e:
            print(f"  [ERROR] {os.path.basename(md_path)[:50]}: {str(e)[:50]}")
            if "429" in str(e):
                print("  Limite de API alcanzado. Espera 1 minuto y ejecuta de nuevo.")
                return
    
    print("=" * 40)
    print(f"Fragmentos en base ahora: {procesador.coleccion.count()}")
    print("Lote completado. Para continuar ejecuta:")
    print("  py indexar_por_lotes.py")

if __name__ == "__main__":
    main()
