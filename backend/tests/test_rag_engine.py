"""Lógica del motor RAG con ChromaDB y DeepSeek simulados."""

from types import SimpleNamespace

import pytest

import rag_engine


def documento(titulo="Reglamento", texto="Texto del documento"):
    return {"titulo": titulo, "documento": texto, "distancia": 0.2}


# ── Detección de fallback ──
def test_fallback_cuando_no_hay_documentos():
    assert rag_engine._detectar_fallback("cualquier cosa", []) == (True, "no_documents")


@pytest.mark.parametrize("frase", rag_engine.FALLBACK_PHRASES)
def test_fallback_detecta_cada_frase_conocida(frase):
    respuesta = f"Lo siento, {frase.upper()} sobre eso."
    assert rag_engine._detectar_fallback(respuesta, [documento()]) == (
        True,
        "fallback_response",
    )


def test_respuesta_normal_no_es_fallback():
    resultado = rag_engine._detectar_fallback("La matrícula es en marzo.", [documento()])
    assert resultado == (False, None)


# ── Generación de respuestas ──
class DeepSeekFalso:
    def __init__(self, respuesta="Respuesta simulada", error=None):
        self.llamadas = []
        self._respuesta = respuesta
        self._error = error
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

    def _create(self, **kwargs):
        self.llamadas.append(kwargs)
        if self._error:
            raise self._error
        mensaje = SimpleNamespace(content=self._respuesta)
        return SimpleNamespace(choices=[SimpleNamespace(message=mensaje)])


@pytest.fixture
def sin_ia(monkeypatch):
    monkeypatch.setattr(rag_engine, "deepseek_client", None)


def usar_cliente(monkeypatch, **kwargs):
    cliente = DeepSeekFalso(**kwargs)
    monkeypatch.setattr(rag_engine, "deepseek_client", cliente)
    return cliente


def test_sin_documentos_no_llama_a_la_ia(monkeypatch):
    cliente = usar_cliente(monkeypatch)
    respuesta = rag_engine.generar_respuesta("hola", [])
    assert "no encontré información" in respuesta
    assert cliente.llamadas == []


def test_modo_offline_cita_los_documentos(sin_ia):
    respuesta = rag_engine.generar_respuesta("hola", [documento("Becas", "x" * 900)])
    assert "Becas" in respuesta
    assert "sin IA" in respuesta
    assert "x" * 500 in respuesta
    assert "x" * 501 not in respuesta
    assert "movilidad reducida" not in respuesta


def test_modo_offline_indica_movilidad_reducida(sin_ia):
    respuesta = rag_engine.generar_respuesta(
        "¿dónde queda?", [documento()], reduced_mobility=True
    )
    assert "movilidad reducida" in respuesta


def test_prompt_incluye_contexto_y_consulta(monkeypatch):
    cliente = usar_cliente(monkeypatch)
    respuesta = rag_engine.generar_respuesta(
        "¿Cuándo es la matrícula?", [documento("Calendario", "En marzo")]
    )

    assert respuesta == "Respuesta simulada"
    llamada = cliente.llamadas[0]
    system, user = llamada["messages"]
    assert llamada["model"] == "deepseek-chat"
    assert "Fragmento de Calendario:\nEn marzo" in system["content"]
    assert user == {"role": "user", "content": "¿Cuándo es la matrícula?"}
    assert rag_engine._INSTRUCCIONES_MOVILIDAD_REDUCIDA not in system["content"]


def test_prompt_incluye_instrucciones_de_accesibilidad(monkeypatch):
    cliente = usar_cliente(monkeypatch)
    rag_engine.generar_respuesta("ruta", [documento()], reduced_mobility=True)
    system = cliente.llamadas[0]["messages"][0]["content"]
    assert rag_engine._INSTRUCCIONES_MOVILIDAD_REDUCIDA in system


def test_prompt_limita_el_contexto_a_15_fragmentos(monkeypatch):
    cliente = usar_cliente(monkeypatch)
    rag_engine.generar_respuesta("x", [documento(f"doc-{i}") for i in range(20)])
    system = cliente.llamadas[0]["messages"][0]["content"]
    assert "doc-14" in system
    assert "doc-15" not in system


@pytest.mark.parametrize(
    "error, esperado",
    [
        (RuntimeError("Error code: 429"), "saturado"),
        (RuntimeError("timeout"), "error temporal"),
    ],
)
def test_errores_de_la_ia_devuelven_mensaje_amable(monkeypatch, error, esperado):
    usar_cliente(monkeypatch, error=error)
    respuesta = rag_engine.generar_respuesta("hola", [documento()])
    assert esperado in respuesta
    assert str(error) not in respuesta


# ── Búsqueda híbrida ──
class ProcesadorFalso:
    def __init__(self, resultados, error=None):
        self._resultados = resultados
        self._error = error
        self.coleccion = SimpleNamespace(count=lambda: len(resultados))
        self.k_pedido = None

    def buscar(self, consulta, k):
        self.k_pedido = k
        if self._error:
            raise self._error
        return [dict(r) for r in self._resultados]


def resultado(titulo, texto, distancia):
    return {"documento": texto, "metadata": {"titulo": titulo}, "distancia": distancia}


def usar_procesador(monkeypatch, resultados, **kwargs):
    procesador = ProcesadorFalso(resultados, **kwargs)
    monkeypatch.setattr(rag_engine, "_procesador_instancia", procesador)
    # buscar_en_chromadb importa el módulo aunque la instancia ya exista.
    modulo = SimpleNamespace(ProcesadorChromaDB=None)
    monkeypatch.setitem(__import__("sys").modules, "procesar_chromadb", modulo)
    return procesador


def test_busqueda_ordena_por_distancia_sin_palabras_clave(monkeypatch):
    procesador = usar_procesador(
        monkeypatch,
        [resultado("lejano", "a", 0.9), resultado("cercano", "b", 0.1)],
    )
    docs = rag_engine.buscar_en_chromadb("zzz", k=5)
    assert [d["titulo"] for d in docs] == ["cercano", "lejano"]
    assert procesador.k_pedido == 2  # re-ranking sobre toda la colección


def test_busqueda_premia_palabras_clave_ignorando_tildes(monkeypatch):
    usar_procesador(
        monkeypatch,
        [
            resultado("Otro", "sin relación", 0.30),
            resultado("Matrícula", "Proceso de matricula anual", 0.40),
        ],
    )
    docs = rag_engine.buscar_en_chromadb("¿Cómo es la MATRICULA?", k=5)
    # 0.15 (título) + 0.05 (texto) compensan la diferencia de distancia.
    assert docs[0]["titulo"] == "Matrícula"


def test_busqueda_no_premia_stopwords(monkeypatch):
    usar_procesador(
        monkeypatch,
        [
            resultado("Cercano", "nada", 0.30),
            resultado("PUCV universidad", "estudiantes pucv", 0.40),
        ],
    )
    docs = rag_engine.buscar_en_chromadb("universidad estudiantes pucv", k=5)
    assert docs[0]["titulo"] == "Cercano"


def test_busqueda_respeta_k_y_formato(monkeypatch):
    usar_procesador(
        monkeypatch, [resultado(f"d{i}", "t", i / 10) for i in range(6)]
    )
    docs = rag_engine.buscar_en_chromadb("zzz", k=2)
    assert docs == [
        {"documento": "t", "titulo": "d0", "distancia": 0.0},
        {"documento": "t", "titulo": "d1", "distancia": 0.1},
    ]


def test_busqueda_devuelve_lista_vacia_si_chroma_falla(monkeypatch):
    usar_procesador(monkeypatch, [], error=RuntimeError("sin base"))
    assert rag_engine.buscar_en_chromadb("hola") == []


# ── Orquestación ──
def test_chat_arma_la_respuesta_completa(monkeypatch, sin_ia):
    documentos = [documento("Becas", "Beca de alimentación")]
    monkeypatch.setattr(rag_engine, "buscar_en_chromadb", lambda c, k: documentos)

    salida = rag_engine.chat("becas")

    assert salida["consulta"] == "becas"
    assert salida["documentos"] == documentos
    assert salida["total_docs"] == 1
    assert salida["is_fallback"] is False
    assert salida["fallback_reason"] is None


def test_chat_marca_fallback_sin_documentos(monkeypatch, sin_ia):
    monkeypatch.setattr(rag_engine, "buscar_en_chromadb", lambda c, k: [])
    salida = rag_engine.chat("algo desconocido")
    assert salida["is_fallback"] is True
    assert salida["fallback_reason"] == "no_documents"
