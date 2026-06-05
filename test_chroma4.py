import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), "scripts"))
sys.path.append(os.path.join(os.path.dirname(__file__), "backend"))

from scripts.procesar_chromadb import ProcesadorChromaDB

def check():
    p = ProcesadorChromaDB(ruta_persistencia="./chroma_db_v2")
    results = p.coleccion.get(where={"titulo": "02_TEXTO_Edificio_IBC_-_Estudiantes_PUCV"})
    print(f"Fragments found: {len(results['ids'])}")
    if len(results['ids']) > 0:
        print("First fragment:")
        print(results['documents'][0])

if __name__ == "__main__":
    check()
