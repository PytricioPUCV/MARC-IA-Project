import sys
import os

sys.path.append(os.path.join(os.path.dirname(__file__), "scripts"))
sys.path.append(os.path.join(os.path.dirname(__file__), "backend"))

from backend.rag_engine import buscar_en_chromadb, _procesador_instancia

def test_query():
    consulta = "¿Cómo está compuesto el edificio Isabel Brown Caces?"
    
    # Force _procesador_instancia initialization
    buscar_en_chromadb(consulta, k=1)
    
    # We will replicate the logic to see the raw scores
    import unicodedata
    def strip_accents(s):
        return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
    
    total_docs = _procesador_instancia.coleccion.count()
    print(f"Total docs in ChromaDB: {total_docs}")
    resultados_brutos = _procesador_instancia.buscar(consulta, k=total_docs)
    
    stopwords = {'en', 'que', 'meses', 'del', 'ano', 'se', 'pueden', 'las', 'los', 'de', 'la', 'el', 'a', 'y', 'o', 'por', 'para', 'con', 'son', 'al', 'una', 'universidad', 'estudiante', 'estudiantes', 'pucv'}
    palabras_query = [strip_accents(p.lower().strip("¿?.,!()")) for p in consulta.split()]
    palabras_clave = [p for p in palabras_query if p not in stopwords and len(p) > 2]
    
    print(f"Keywords: {palabras_clave}")
    
    for r in resultados_brutos:
        score = 0
        texto_lower = strip_accents(r['documento'].lower())
        titulo_lower = strip_accents(r['metadata'].get('titulo', '').lower())
        
        for p in palabras_clave:
            if p in titulo_lower:
                score += 20
            if p in texto_lower:
                score += 10
        r['score_hibrido'] = score - (r['distancia'] or 0)
        
    resultados_ordenados = sorted(resultados_brutos, key=lambda x: x['score_hibrido'], reverse=True)
    
    print("\n--- TOP 10 OVERALL ---")
    for i, r in enumerate(resultados_ordenados[:10]):
        print(f"#{i+1} | Score: {r['score_hibrido']:.2f} | Dist: {r['distancia']:.4f} | Titulo: {r['metadata']['titulo']}")
        print(f"Snippet: {r['documento'][:100]}")
        print()
        
    print("\n--- WHERE IS IBC? ---")
    for r in resultados_ordenados:
        if "ibc" in r['metadata']['titulo'].lower() or "brown caces" in r['documento'].lower():
            print(f"Score: {r['score_hibrido']:.2f} | Dist: {r['distancia']:.4f} | Titulo: {r['metadata']['titulo']}")
            print(f"Snippet: {r['documento'][:100]}")
            print()
            break

if __name__ == "__main__":
    test_query()
