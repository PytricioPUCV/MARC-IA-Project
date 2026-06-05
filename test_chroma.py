import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), "scripts"))
sys.path.append(os.path.join(os.path.dirname(__file__), "backend"))

from backend.rag_engine import buscar_en_chromadb

def test_query():
    docs = buscar_en_chromadb("¿Cómo está compuesto el edificio Isabel Brown Caces?", k=10)
    for i, doc in enumerate(docs):
        print(f"--- Doc {i+1} ---")
        print(f"Title: {doc['titulo']}")
        print(f"Distancia: {doc['distancia']}")
        print(f"Text snippet: {doc['documento'][:200]}")
        print()

if __name__ == "__main__":
    test_query()
