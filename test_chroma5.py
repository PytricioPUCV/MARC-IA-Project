import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), "scripts"))
sys.path.append(os.path.join(os.path.dirname(__file__), "backend"))

from scripts.procesar_chromadb import ProcesadorChromaDB

def check():
    p = ProcesadorChromaDB(ruta_persistencia="./chroma_db_v2")
    results = p.coleccion.get()
    
    titles = set()
    for meta in results['metadatas']:
        if 'titulo' in meta:
            titles.add(meta['titulo'])
            
    print("Titles in ChromaDB:")
    for t in sorted(list(titles)):
        print(f"- {t}")

if __name__ == "__main__":
    check()
