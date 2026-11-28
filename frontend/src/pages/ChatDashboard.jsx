import { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import { useNavigate } from 'react-router-dom';
import {
  Brain, LogOut, Send, Sparkles, Accessibility,
  MessageSquare, Loader2, AlertCircle, Info,
  ThumbsUp, ThumbsDown, Menu, Home, MapPin
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import ChatSidebar from '../components/ChatSidebar';
import { apiFetch } from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/* ─── Header ─── */
function ChatHeader({ onMenuClick }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="chat-header">
      <div className="flex items-center gap-3">
        <button
          onClick={onMenuClick}
          className="md:hidden p-2 -ml-2 text-marc-text-muted hover:text-white transition-colors cursor-pointer"
          aria-label="Abrir menú"
        >
          <Menu size={24} />
        </button>
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-marc-primary to-marc-accent flex items-center justify-center shadow-lg shadow-marc-primary/20">
          <Brain size={18} className="text-white" />
        </div>
        <span className="text-lg font-bold text-white hidden sm:inline">
          MARC-<span className="text-marc-primary">IA</span>
        </span>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <button
          onClick={() => navigate('/info')}
          className="flex items-center justify-center gap-1.5 px-3 py-2 min-w-[44px] min-h-[44px] rounded-xl border border-marc-border/50 text-marc-text-muted hover:text-white hover:border-marc-primary/40 text-sm transition-all duration-200 cursor-pointer group"
          aria-label="Volver al inicio"
          title="Volver al inicio"
        >
          <Home size={18} className="group-hover:-translate-y-0.5 transition-transform" />
          <span className="hidden sm:inline">Inicio</span>
        </button>
        <button
          onClick={() => navigate('/profile')}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-marc-surface-card/60 border border-marc-border/50 cursor-pointer hover:border-marc-primary/40 transition-all duration-200"
          aria-label="Ir al perfil"
        >
          <img
            src={user?.picture}
            alt={user?.name}
            className="w-7 h-7 rounded-full border-2 border-marc-primary/40"
            referrerPolicy="no-referrer"
          />
          <span className="text-sm font-medium text-white max-w-[140px] truncate hidden sm:inline">
            {user?.name}
          </span>
        </button>
        <button
          onClick={handleLogout}
          className="flex items-center justify-center gap-1.5 px-3 py-2 min-w-[44px] min-h-[44px] rounded-xl border border-marc-border/50 text-marc-text-muted hover:text-red-400 hover:border-red-500/40 text-sm transition-all duration-200 cursor-pointer group"
        >
          <LogOut size={18} className="group-hover:rotate-6 transition-transform" />
          <span className="hidden sm:inline">Salir</span>
        </button>
      </div>
    </header>
  );
}

/* ─── Feedback Modal ─── */
function FeedbackModal({ isOpen, onClose, onSubmit, feedbackType }) {
  const [rating, setRating] = useState(7);
  const [comment, setComment] = useState('');

  if (!isOpen) return null;

  return (
    <div className="feedback-modal-overlay">
      <div className="feedback-modal">
        <h3 className="feedback-modal-title">
          {feedbackType === 'positive' ? '¡Qué bueno que te sirvió! 👍' : 'Ayúdanos a mejorar 👎'}
        </h3>
        <p className="feedback-modal-subtitle">
          Por favor evalúa la respuesta (1 al 7)
        </p>
        
        <div className="rating-selector">
          {[1, 2, 3, 4, 5, 6, 7].map(num => (
            <button
              key={num}
              onClick={() => setRating(num)}
              className={`rating-btn ${rating === num ? 'active' : ''}`}
            >
              {num}
            </button>
          ))}
        </div>

        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Comentario opcional..."
          className="feedback-textarea"
          maxLength={2000}
        />

        <div className="feedback-modal-actions">
          <button onClick={onClose} className="feedback-btn-cancel">
            Cancelar
          </button>
          <button onClick={() => onSubmit(rating, comment)} className="feedback-btn-submit">
            Enviar Feedback
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Feedback Buttons ─── */
function FeedbackButtons({ question, answer, token, sessionId }) {
  const [selected, setSelected] = useState(null); // 'positive' | 'negative' | null
  const [sending, setSending] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [pendingType, setPendingType] = useState(null);

  const openModal = (type) => {
    if (selected || sending) return;
    setPendingType(type);
    setModalOpen(true);
  };

  const handleFeedbackSubmit = async (rating, comment) => {
    setModalOpen(false);
    if (selected || sending) return;
    setSending(true);
    setSelected(pendingType);

    try {
      await apiFetch(`${API_BASE}/api/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question,
          answer,
          feedback_type: pendingType,
          rating,
          comment,
          session_id: sessionId,
        }),
      });
    } catch {
      // Silently fail — feedback is non-critical
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div className="feedback-buttons">
        <button
          onClick={() => openModal('positive')}
          disabled={selected !== null}
          className={`feedback-btn ${selected === 'positive' ? 'feedback-btn--positive-active' : ''} ${selected && selected !== 'positive' ? 'feedback-btn--dimmed' : ''}`}
          aria-label="Respuesta útil"
          title="Respuesta útil"
        >
          <ThumbsUp size={14} />
        </button>
        <button
          onClick={() => openModal('negative')}
          disabled={selected !== null}
          className={`feedback-btn ${selected === 'negative' ? 'feedback-btn--negative-active' : ''} ${selected && selected !== 'negative' ? 'feedback-btn--dimmed' : ''}`}
          aria-label="Respuesta no útil"
          title="Respuesta no útil"
        >
          <ThumbsDown size={14} />
        </button>
        {selected && (
          <span className="feedback-thanks">
            {selected === 'positive' ? '¡Gracias por tu feedback!' : 'Gracias por tu feedback!'}
          </span>
        )}
      </div>

      <FeedbackModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleFeedbackSubmit}
        feedbackType={pendingType}
      />
    </>
  );
}

/* ─── Building Image Card ─── */
function BuildingImage({ buildingImage }) {
  const [imgError, setImgError] = useState(false);

  if (!buildingImage || imgError) return null;

  const imgSrc = buildingImage.image_url.startsWith('/')
    ? `${API_BASE}${buildingImage.image_url}`
    : buildingImage.image_url;

  return (
    <div className="building-image-card">
      <img
        src={imgSrc}
        alt={buildingImage.image_alt}
        className="building-image"
        onError={() => setImgError(true)}
        loading="lazy"
      />
      <div className="building-image-caption">
        <MapPin size={13} />
        <span>{buildingImage.image_alt}</span>
      </div>
    </div>
  );
}

/* ─── Mensaje del chat ─── */
function ChatMessage({ mensaje, questionText, token, sessionId }) {
  const esUsuario = mensaje.rol === 'usuario';
  const [showSources, setShowSources] = useState(false);

  return (
    <div className={`flex gap-3 ${esUsuario ? 'flex-row-reverse' : ''} animate-[slide-up_0.3s_ease-out]`}>
      <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
        esUsuario
          ? 'bg-gradient-to-br from-marc-primary to-marc-accent'
          : 'bg-marc-primary/20 border border-marc-primary/30'
      }`}>
        {esUsuario ? (
          <MessageSquare size={14} className="text-white" />
        ) : (
          <Brain size={14} className="text-marc-primary" />
        )}
      </div>

      <div className={`max-w-[80%] ${esUsuario ? 'text-right' : ''}`}>
        <div className={`inline-block px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
          esUsuario
            ? 'bg-gradient-to-r from-marc-primary to-marc-accent text-white'
            : 'bg-marc-surface-card border border-marc-border/50 text-marc-text'
        }`}>
          <div className="flex flex-col gap-2 [&_strong]:font-bold [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4">
            <ReactMarkdown>
              {mensaje.texto}
            </ReactMarkdown>
          </div>
        </div>

        {/* Building image — only on bot messages */}
        {!esUsuario && mensaje.buildingImage && (
          <BuildingImage buildingImage={mensaje.buildingImage} />
        )}

        {/* Sources Toggle */}
        {!esUsuario && mensaje.documentos && mensaje.documentos.length > 0 && (
          <div className="mt-2">
            <button
              onClick={() => setShowSources(!showSources)}
              className="flex items-center gap-1.5 text-xs text-marc-primary hover:text-marc-primary-light transition-colors"
            >
              <Info size={12} />
              <span>{showSources ? 'Ocultar fuentes' : `Ver fuentes (${mensaje.documentos.length})`}</span>
            </button>
            
            {showSources && (
              <div className="mt-2 flex flex-col gap-1.5">
                {mensaje.documentos.map((doc, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-1.5 px-3 py-1.5 rounded-md bg-marc-primary/10 border border-marc-primary/20 text-xs text-marc-primary/90 leading-tight"
                  >
                    <div className="mt-0.5 flex-shrink-0">•</div>
                    <span className="break-all sm:break-normal">{doc.titulo}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Feedback buttons — only on bot messages */}
        {!esUsuario && questionText && (
          <FeedbackButtons
            question={questionText}
            answer={mensaje.texto}
            token={token}
            sessionId={sessionId}
          />
        )}
      </div>
    </div>
  );
}

/* ─── Lista de mensajes ─── */
function ChatMessages({ mensajes, cargando, onSuggestionClick, token, sessionId }) {
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensajes]);

  if (mensajes.length === 0) {
    return <EmptyState onSuggestionClick={onSuggestionClick} />;
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
      {mensajes.map((msg, i) => {
        // Find the preceding user message to pair question/answer for feedback
        let questionText = null;
        if (msg.rol === 'bot') {
          for (let j = i - 1; j >= 0; j--) {
            if (mensajes[j].rol === 'usuario') {
              questionText = mensajes[j].texto;
              break;
            }
          }
        }
        return (
          <ChatMessage
            key={i}
            mensaje={msg}
            questionText={questionText}
            token={token}
            sessionId={sessionId}
          />
        );
      })}

      {cargando && (
        <div className="flex gap-3 animate-[slide-up_0.3s_ease-out]">
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-marc-primary/20 border border-marc-primary/30 flex items-center justify-center">
            <Brain size={14} className="text-marc-primary" />
          </div>
          <div className="bg-marc-surface-card border border-marc-border/50 rounded-2xl px-4 py-3">
            <Loader2 size={18} className="text-marc-primary animate-spin" />
          </div>
        </div>
      )}

      <div ref={messagesEndRef} />
    </div>
  );
}

/* ─── Estado vacio ─── */
function EmptyState({ onSuggestionClick }) {
  const suggestions = [
    '¿Cuándo es la inscripción de ramos?',
    '¿Dónde queda la biblioteca?',
    '¿Cómo postulo a una beca?',
    '¿Cuáles son los requisitos de admisión?',
  ];

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 animate-[fade-in_0.6s_ease-out]">
      <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-marc-primary/15 to-marc-accent/15 border border-marc-primary/20 flex items-center justify-center mb-6 animate-[float_6s_ease-in-out_infinite]">
        <Sparkles size={36} className="text-marc-primary" />
      </div>

      <h2 className="text-xl sm:text-2xl font-bold text-white mb-2 text-center">
        Bienvenido a MARC-IA
      </h2>
      <p className="text-marc-text-muted text-sm sm:text-base max-w-md text-center mb-8 leading-relaxed">
        Tu asistente virtual institucional. Pregúntame lo que necesites sobre la PUCV.
      </p>

      <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2.5">
        {suggestions.map((s) => (
          <button
            key={s}
            onClick={() => onSuggestionClick(s)}
            className="px-4 py-3 min-h-[44px] rounded-xl bg-marc-surface-card/60 border border-marc-border/50 text-marc-text-muted text-sm hover:border-marc-primary/40 hover:text-white hover:bg-marc-surface-card transition-all duration-200 cursor-pointer group"
          >
            <span className="flex items-center gap-2">
              <MessageSquare size={14} className="text-marc-primary/60 group-hover:text-marc-primary transition-colors" />
              {s}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ─── Input de mensaje ─── */
function MessageInput({ onEnviar, deshabilitado }) {
  const [mensaje, setMensaje] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const texto = mensaje.trim();
    if (!texto || deshabilitado) return;
    onEnviar(texto);
    setMensaje('');
  };

  return (
    <div className="chat-input-area">
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto w-full">
        <div className="chat-input-container">
          <input
            ref={inputRef}
            type="text"
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
            placeholder="Escribe tu consulta aquí..."
            className="chat-input"
            autoComplete="off"
            disabled={deshabilitado}
          />
          <button
            type="submit"
            disabled={!mensaje.trim() || deshabilitado}
            className="chat-send-button"
            aria-label="Enviar mensaje"
          >
            {deshabilitado ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Send size={18} />
            )}
          </button>
        </div>
        <p className="text-xs text-marc-text-muted/60 text-center mt-2.5">
          MARC-IA puede cometer errores. Verifica la información importante.
        </p>
      </form>
    </div>
  );
}

/* ─── Banner de error ─── */
function ErrorBanner({ mensaje, onCerrar }) {
  if (!mensaje) return null;

  return (
    <div className="mx-4 mt-2 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center gap-2.5 text-sm text-red-300 animate-[slide-up_0.3s_ease-out]">
      <AlertCircle size={16} className="flex-shrink-0" />
      <span className="flex-1">{mensaje}</span>
      <button
        onClick={onCerrar}
        className="text-red-400/60 hover:text-red-300 cursor-pointer"
        aria-label="Cerrar"
      >
        x
      </button>
    </div>
  );
}

/* ═══════════════════════════════════════════
   CHAT DASHBOARD — Main
   ═══════════════════════════════════════════ */
export default function ChatDashboard() {
  const { user, token } = useAuth();

  const [mensajes, setMensajes] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  
  const [sessions, setSessions] = useState([]);
  const [currentSessionId, setCurrentSessionId] = useState(null);
  const [loadingSessions, setLoadingSessions] = useState(Boolean(token));
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  // Track which building images have been shown in the current visual session
  const [shownBuildingImages, setShownBuildingImages] = useState({});


  const fetchSessions = useCallback(() => (
    apiFetch(`${API_BASE}/api/sessions`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async (res) => {
        if (res.ok) {
          setSessions(await res.json());
        }
      })
      .catch(() => {
        // silenciar error de sesiones
      })
      .finally(() => setLoadingSessions(false))
  ), [token]);

  useEffect(() => {
    if (token) {
      fetchSessions();
    }
  }, [token, fetchSessions]);

  const loadMessages = async (sessionId) => {
    try {
      setCargando(true);
      setMensajes([]);
      const res = await apiFetch(`${API_BASE}/api/sessions/${sessionId}/messages`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setMensajes(data.map(m => ({
          rol: m.role === 'usuario' ? 'usuario' : 'bot',
          texto: m.content,
          documentos: []
        })));
      }
    } catch {
      setError('Error al cargar mensajes de la sesión');
    } finally {
      setCargando(false);
      setIsSidebarOpen(false);
    }
  };

  const handleSelectSession = (sessionId) => {
    setCurrentSessionId(sessionId);
    loadMessages(sessionId);
  };

  const handleNewChat = () => {
    setCurrentSessionId(null);
    setMensajes([]);
    setShownBuildingImages({});
    setIsSidebarOpen(false);
  };

  const handleDeleteSession = async (sessionId) => {
    if (!window.confirm('¿Seguro que quieres eliminar esta conversación?')) return;
    try {
      const res = await apiFetch(`${API_BASE}/api/sessions/${sessionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.ok) {
        setSessions(prev => prev.filter(s => s.id !== sessionId));
        if (currentSessionId === sessionId) {
          handleNewChat();
        }
      }
    } catch {
      // silenciar error
    }
  };


  const enviarMensaje = async (texto) => {
    setMensajes((prev) => [...prev, { rol: 'usuario', texto }]);
    setCargando(true);
    setError(null);

    try {
      const response = await apiFetch(`${API_BASE}/api/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ 
          consulta: texto,
          session_id: currentSessionId
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.detail || 'Error al obtener respuesta');
      }

      const data = await response.json();

      if (data.session_id && data.session_id !== currentSessionId) {
        setCurrentSessionId(data.session_id);
        setLoadingSessions(true);
        fetchSessions();
      }

      // Determine if we should attach the building image
      let buildingImage = null;
      if (data.building_image) {
        const bldKey = data.building_image.building;
        if (!shownBuildingImages[bldKey]) {
          buildingImage = data.building_image;
          setShownBuildingImages(prev => ({ ...prev, [bldKey]: true }));
        }
      }

      setMensajes((prev) => [
        ...prev,
        {
          rol: 'bot',
          texto: data.respuesta,
          documentos: data.documentos || [],
          buildingImage,
        },
      ]);
    } catch (err) {
      let mensajeError = 'Lo siento, ocurrió un error al procesar tu consulta. Por favor, intenta de nuevo en unos momentos.';
      if (err.message && err.message.includes('429')) {
        mensajeError = 'El servicio está temporalmente saturado. Por favor, espera unos minutos e intenta de nuevo. 🙏';
      } else if (err.message && err.message.includes('fetch')) {
        mensajeError = 'No se pudo conectar con el servidor. Verifica tu conexión a internet.';
      }
      setMensajes((prev) => [
        ...prev,
        {
          rol: 'bot',
          texto: mensajeError,
        },
      ]);
      setError(mensajeError);
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="chat-layout h-[100dvh] overflow-hidden">
      <ChatHeader onMenuClick={() => setIsSidebarOpen(true)} />
      <div className="flex flex-1 overflow-hidden relative">
        <ChatSidebar 
          sessions={sessions}
          currentSessionId={currentSessionId}
          loadingSessions={loadingSessions}
          onSelectSession={handleSelectSession}
          onNewChat={handleNewChat}
          onDeleteSession={handleDeleteSession}
          isOpen={isSidebarOpen}
          setIsOpen={setIsSidebarOpen}
        />
        <main className="chat-main flex-1 overflow-hidden relative flex flex-col">
          <ErrorBanner mensaje={error} onCerrar={() => setError(null)} />

          {/* ── Badge de movilidad reducida ── */}
          {user?.reduced_mobility && (
            <div className="accessibility-badge" id="accessibility-badge">
              <Accessibility size={15} />
              <span>♿ Movilidad reducida activa</span>
            </div>
          )}

          <ChatMessages mensajes={mensajes} cargando={cargando} onSuggestionClick={enviarMensaje} token={token} sessionId={currentSessionId} />
          <MessageInput onEnviar={enviarMensaje} deshabilitado={cargando} />
        </main>
      </div>
    </div>
  );
}