import os
import chromadb
from chromadb.config import Settings
from typing import List, Dict, Any
import re
import warnings
warnings.filterwarnings('ignore')

# Modelo de embeddings local (funciona sin API key)
try:
    from sentence_transformers import SentenceTransformer
    # Usar modelo multilingue para que entienda bien las consultas en español
    _modelo_local = SentenceTransformer('paraphrase-multilingual-MiniLM-L12-v2')
    DIMENSION_EMBEDDING = 384
except ImportError:
    _modelo_local = None
    DIMENSION_EMBEDDING = 384  # Por defecto, aunque no podamos generar embeddings


_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
_DEFAULT_DB_PATH = os.path.join(_PROJECT_ROOT, "chroma_db_v2")

# Línea con el correo de quien validó un reporte. Se queda fuera del índice, y por
# lo tanto de lo que se envía a la IA, también en reportes creados antes.
_LINEA_VALIDADOR = re.compile(r"(?im)^[ \t>*_-]*Validado por[ \t*_]*:.*(?:\n|$)")


def quitar_datos_del_validador(texto: str) -> str:
    return _LINEA_VALIDADOR.sub("", texto)


class ProcesadorChromaDB:
    def __init__(self, ruta_persistencia: str = None):
        """Inicializar ChromaDB con embeddings locales"""
        if ruta_persistencia is None or ruta_persistencia == "./chroma_db_v2":
            # Usar ruta relativa para evitar problemas con caracteres especiales
            ruta_persistencia = os.path.relpath(_DEFAULT_DB_PATH, start=os.getcwd())
            
        self.cliente = chromadb.PersistentClient(
            path=ruta_persistencia,
            settings=Settings(anonymized_telemetry=False)
        )

        # Crear o obtener colección (ahora con 384 dimensiones)
        try:
            self.coleccion = self.cliente.get_collection("documentos_universidad")
        except:
            self.coleccion = self.cliente.create_collection(
                name="documentos_universidad",
                metadata={"hnsw:space": "cosine"}
            )

    def dividir_texto(self, texto: str, tamano: int = 5000) -> List[str]:
        """Divide texto en fragmentos"""
        texto = re.sub(r'\s+', ' ', texto).strip()
        oraciones = re.split(r'(?<=[.!?])\s+', texto)

        fragmentos = []
        fragmento_actual = ""

        for oracion in oraciones:
            if len(fragmento_actual) + len(oracion) > tamano and fragmento_actual:
                fragmentos.append(fragmento_actual.strip())
                fragmento_actual = oracion
            else:
                fragmento_actual += " " + oracion if fragmento_actual else oracion

        if fragmento_actual:
            fragmentos.append(fragmento_actual.strip())

        return fragmentos

    def generar_embedding(self, texto: str) -> List[float]:
        """Genera embedding usando modelo local"""
        if _modelo_local is None:
            raise RuntimeError("sentence-transformers no está instalado. Ejecuta: pip install sentence-transformers")
        
        embedding = _modelo_local.encode(texto)
        return embedding.tolist()

    def agregar_documento(self, titulo: str, contenido: str):
        """Agrega documento a ChromaDB"""
        fragmentos = self.dividir_texto(quitar_datos_del_validador(contenido))

        for i, fragmento in enumerate(fragmentos):
            # Enriquecer el fragmento con el titulo para mantener el contexto en la busqueda
            texto_enriquecido = f"[{titulo}] {fragmento}"
            
            embedding = self.generar_embedding(texto_enriquecido)
            id_fragmento = f"{titulo}_frag_{i}_{hash(fragmento)}"

            self.coleccion.add(
                embeddings=[embedding],
                documents=[texto_enriquecido],
                metadatas=[{
                    "titulo": titulo,
                    "fragmento_num": i,
                    "total_fragmentos": len(fragmentos)
                }],
                ids=[id_fragmento]
            )

        # Evitar imprimir el titulo que puede contener caracteres no ascii
        print(f"[OK] Agregados {len(fragmentos)} fragmentos")

    def buscar(self, consulta: str, k: int = 5) -> List[Dict]:
        """Busca documentos similares"""
        embedding_consulta = self.generar_embedding(consulta)

        resultados = self.coleccion.query(
            query_embeddings=[embedding_consulta],
            n_results=k
        )

        documentos = []
        for i in range(len(resultados['ids'][0])):
            documentos.append({
                'id': resultados['ids'][0][i],
                'documento': resultados['documents'][0][i],
                'metadata': resultados['metadatas'][0][i],
                'distancia': resultados['distances'][0][i] if 'distances' in resultados else None
            })

        return documentos

    def procesar_archivo(self, ruta_archivo: str):
        """Procesa un archivo de texto"""
        with open(ruta_archivo, 'r', encoding='utf-8') as f:
            contenido = f.read()

        titulo = os.path.basename(ruta_archivo).replace('.txt', '').replace('.md', '')
        self.agregar_documento(titulo, contenido)


# ==================== EJEMPLO DE USO ====================

def main():
    procesador = ProcesadorChromaDB()

    directorio_docs = "documentos"
    archivos_procesados = 0

    print(f"Buscando archivos .txt y .md en: {directorio_docs}...")
    for root, dirs, files in os.walk(directorio_docs):
        for file in files:
            if file.endswith('.txt') or file.endswith('.md'):
                ruta_completa = os.path.join(root, file)
                try:
                    procesador.procesar_archivo(ruta_completa)
                    archivos_procesados += 1
                except Exception as e:
                    pass # Evitar imprimir errores que causen crash en consola

    print(f"\n[FINALIZADO] Se procesaron {archivos_procesados} archivos en total.")

    consulta = "¿Cuáles son los programas de ingeniería?"
    resultados = procesador.buscar(consulta)

    print(f"\nResultados para: '{consulta}'")
    for r in resultados:
        print(f"📄 {r['metadata']['titulo']}")
        print(f"   {r['documento'][:200]}...")
        print(f"   Distancia: {r['distancia']:.4f}\n")


if __name__ == "__main__":
    main()