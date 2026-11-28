"""
rag_engine.py — Motor de RAG (Retrieval Augmented Generation)

Se conecta a ChromaDB, busca documentos relevantes por embedding,
consulta DeepSeek para generar respuestas contextualizadas.
"""

"""
rag_engine.py — Motor de RAG local sin dependencia de API externa.
Usa sentence-transformers para embeddings y ChromaDB para búsqueda.
"""

import os
import sys
import warnings
from openai import OpenAI
warnings.filterwarnings('ignore')

# Configurar DeepSeek (usa API compatible con OpenAI)
DEEPSEEK_API_KEY = os.getenv("DEEPSEEK_API_KEY")
deepseek_client = None
if DEEPSEEK_API_KEY:
    deepseek_client = OpenAI(
        api_key=DEEPSEEK_API_KEY,
        base_url="https://api.deepseek.com"
    )

# Agregar raiz del proyecto y directorio scripts al path para importar procesar_chromadb
_PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if _PROJECT_ROOT not in sys.path:
    sys.path.insert(0, _PROJECT_ROOT)
_SCRIPTS_DIR = os.path.join(_PROJECT_ROOT, "scripts")
if _SCRIPTS_DIR not in sys.path:
    sys.path.insert(0, _SCRIPTS_DIR)


_procesador_instancia = None

def buscar_en_chromadb(consulta: str, k: int = 15) -> list:
    """Busca en la base de datos vectorial y devuelve lista de dicts con Hybrid Re-ranking."""
    global _procesador_instancia
    from procesar_chromadb import ProcesadorChromaDB
    import unicodedata
    
    def strip_accents(s):
        return ''.join(c for c in unicodedata.normalize('NFD', s) if unicodedata.category(c) != 'Mn')
    
    if _procesador_instancia is None:
        # Usar ruta relativa para evitar problemas con caracteres especiales
        ruta_absoluta_db = os.path.join(_PROJECT_ROOT, "chroma_db_v2")
        ruta_relativa_db = os.path.relpath(ruta_absoluta_db, start=os.getcwd())
        _procesador_instancia = ProcesadorChromaDB(ruta_persistencia=ruta_relativa_db)
        
    try:
        # Pedimos todos los resultados a la BD vectorial para hacer un re-ranking local completo (Hybrid Search)
        total_docs = _procesador_instancia.coleccion.count()
        resultados_brutos = _procesador_instancia.buscar(consulta, k=total_docs)
        
        # Extraer palabras clave de la consulta ignorando stopwords
        stopwords = {'como', 'cual', 'cuales', 'quien', 'quienes', 'donde', 'cuando', 'cuanto', 'cuantos', 'cuantas', 'hay', 'esta', 'este', 'esto', 'estas', 'estos', 'tiene', 'tienen', 'son', 'sus', 'en', 'que', 'meses', 'del', 'ano', 'se', 'pueden', 'las', 'los', 'de', 'la', 'el', 'a', 'y', 'o', 'por', 'para', 'con', 'son', 'al', 'una', 'universidad', 'estudiante', 'estudiantes', 'pucv'}
        palabras_query = [strip_accents(p.lower().strip("¿?.,!()")) for p in consulta.split()]
        palabras_clave = [p for p in palabras_query if p not in stopwords and len(p) > 2]
        
        # Re-ranking: dar puntaje extra a los fragmentos que contienen exactamente la palabra clave
        for r in resultados_brutos:
            score = 0
            texto_lower = strip_accents(r['documento'].lower())
            titulo_lower = strip_accents(r['metadata'].get('titulo', '').lower())
            
            for p in palabras_clave:
                if p in titulo_lower:
                    score += 0.15
                if p in texto_lower:
                    score += 0.05
            
            # El score final combina la similitud semántica (menor distancia = mejor) con el boost de keywords
            r['score_hibrido'] = score - r['distancia']
            
        # Ordenamos de mayor a menor score híbrido
        resultados_ordenados = sorted(resultados_brutos, key=lambda x: x['score_hibrido'], reverse=True)
        top_resultados = resultados_ordenados[:k]
        
        docs = []
        for r in top_resultados:
            docs.append({
                'documento': r['documento'],
                'titulo': r['metadata'].get('titulo', 'Documento'),
                'distancia': r['distancia']
            })
        return docs
    except Exception as e:
        print(f"Error en buscar_en_chromadb: {e}")
        return []


# ── Instrucciones de accesibilidad para movilidad reducida ──
_INSTRUCCIONES_MOVILIDAD_REDUCIDA = """
El usuario tiene activada la preferencia de movilidad reducida.

Al responder preguntas de orientación, ubicación o rutas:
- Prioriza rutas accesibles.
- Evita sugerir escaleras como ruta principal.
- Da preferencia a rampas, ascensores, accesos nivelados o rutas inclusivas cuando esa información esté presente en los documentos recuperados.
- Si los documentos no contienen información suficiente sobre accesibilidad, indícalo claramente.
- No inventes rampas, ascensores, rutas accesibles, tiempos de llegada ni distancias.
- No calcules tiempos exactos de llegada porque no tienes geolocalización ni mapa navegable.
- Si el usuario pregunta "cuánto demora" o "cuánto me tardo", responde que no puedes estimarlo con precisión, pero entrega orientación textual accesible con la información disponible.
"""


def generar_respuesta(consulta: str, documentos: list, reduced_mobility: bool = False) -> str:
    """Genera respuesta basada en los documentos encontrados usando DeepSeek.
    
    Args:
        consulta: Pregunta del usuario.
        documentos: Documentos recuperados de ChromaDB.
        reduced_mobility: Si True, prioriza rutas accesibles en la respuesta.
    """
    if not documentos:
        return "Lo siento, no encontré información relacionada con tu consulta en la base de conocimiento."
    
    # Construir el contexto uniendo los fragmentos recuperados
    contexto = ""
    for i, doc in enumerate(documentos[:15], 1):
        contexto += f"Fragmento de {doc['titulo']}:\n{doc['documento']}\n\n"
        
    if not deepseek_client:
        # Fallback a modo offline
        partes = ["Según la información disponible en nuestros documentos:\n"]
        if reduced_mobility:
            partes.insert(0, "♿ Modo de movilidad reducida activo — priorizando información accesible.\n")
        for i, doc in enumerate(documentos[:15], 1):
            texto = doc['documento'][:500].strip()
            partes.append(f"\n📄 {doc['titulo']}:\n{texto}...")
        partes.append("\n\n*Respuesta generada sin IA (API Key no configurada)*")
        return "\n".join(partes)

    # Construir instrucciones de accesibilidad si aplica
    bloque_accesibilidad = ""
    if reduced_mobility:
        bloque_accesibilidad = f"\n{_INSTRUCCIONES_MOVILIDAD_REDUCIDA}\n"

    system_prompt = f"""Eres MARC-IA, el asistente virtual de la universidad.
Utiliza la siguiente información de contexto para responder la pregunta del usuario. 
Si la respuesta no se encuentra en el contexto, indica amablemente que no tienes esa información y no inventes datos.
Si los documentos recuperados contienen reportes validados por administrador, debes considerarlos como información actualizada del sistema. Indica que la información proviene de un reporte validado y no inventes datos adicionales.
Responde de manera natural, clara y concisa.
{bloque_accesibilidad}
Contexto de la base de conocimiento:
{contexto}"""

    try:
        respuesta = deepseek_client.chat.completions.create(
            model="deepseek-chat",
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": consulta}
            ],
            max_tokens=1024,
            temperature=0.7,
        )
        return respuesta.choices[0].message.content
    except Exception as e:
        print(f"Error al contactar DeepSeek: {e}")
        if '429' in str(e):
            return "El servicio de IA está temporalmente saturado. Por favor, intenta de nuevo en unos minutos. 🙏"
        return "Lo siento, ocurrió un error temporal al procesar tu consulta. Por favor, intenta de nuevo en unos momentos."


# ── Frases de fallback conocidas ──
FALLBACK_PHRASES = [
    "no tengo información",
    "no encontré información",
    "no puedo responder con la información disponible",
    "no tienes esa información",
    "no tengo esa información",
    "no se encuentra en el contexto",
    "no dispongo de información",
    "no cuento con información",
    "fuera de mi conocimiento",
    "no encontré datos",
    "no tengo datos",
]


def _detectar_fallback(respuesta: str, documentos: list) -> tuple[bool, str | None]:
    """Detecta si la respuesta es un fallback y determina el motivo."""
    if not documentos:
        return True, "no_documents"

    respuesta_lower = respuesta.lower()
    for frase in FALLBACK_PHRASES:
        if frase in respuesta_lower:
            return True, "fallback_response"

    return False, None


def chat(consulta: str, reduced_mobility: bool = False) -> dict:
    """
    Funcion principal: recibe consulta, busca documentos, genera respuesta.
    Incluye deteccion de fallback para observabilidad.

    Args:
        consulta: Pregunta del usuario.
        reduced_mobility: Si True, prioriza rutas accesibles en la respuesta.
    """
    documentos = buscar_en_chromadb(consulta, k=5)
    respuesta = generar_respuesta(consulta, documentos, reduced_mobility=reduced_mobility)

    is_fallback, fallback_reason = _detectar_fallback(respuesta, documentos)

    return {
        'consulta': consulta,
        'respuesta': respuesta,
        'documentos': documentos[:5],
        'total_docs': len(documentos),
        'is_fallback': is_fallback,
        'fallback_reason': fallback_reason,
    }

