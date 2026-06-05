import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), "scripts"))
sys.path.append(os.path.join(os.path.dirname(__file__), "backend"))

from backend.rag_engine import buscar_en_chromadb

def test_query():
    consulta = "¿Cuantas bibliotecas tiene la pucv?"
    
    docs = buscar_en_chromadb(consulta, k=5)
    
    print(f"\n--- Top {len(docs)} ---")
    for i, doc in enumerate(docs):
        print(f"#{i+1} | Titulo: {doc['titulo']}")
        print(f"Distancia: {doc['distancia']}")

if __name__ == "__main__":
    test_query()
