import { useState, useRef, useEffect, useCallback } from 'react';
import { Accessibility, AlertCircle, Loader2, X } from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import ChatSidebar from '../components/ChatSidebar';
import Logo from '../components/Logo';
import ChatHeader from '../components/chat/ChatHeader';
import ChatMessage from '../components/chat/ChatMessage';
import EmptyState from '../components/chat/EmptyState';
import MessageInput from '../components/chat/MessageInput';
import { apiFetch } from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/* ─── Lista de mensajes ─── */
function ChatMessages({ mensajes, cargando, onSuggestionClick, token, sessionId }) {
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mensajes]);

  if (mensajes.length === 0) {
    return (
      <div className="chat-scroll">
        <EmptyState onSuggestionClick={onSuggestionClick} />
      </div>
    );
  }

  return (
    <div className="chat-scroll">
      <div className="chat-column" role="log" aria-label="Conversación">
        {mensajes.map((msg, i) => {
          // La calificación se envía junto a la pregunta que originó la respuesta.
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
              apiBase={API_BASE}
              token={token}
              sessionId={sessionId}
            />
          );
        })}

        {cargando && (
          <div className="turn" role="status">
            <Logo compact className="turn-avatar" />
            <p className="answer answer--loading">
              <Loader2 size={18} className="animate-spin" aria-hidden="true" />
              Buscando en los documentos…
            </p>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
    </div>
  );
}

/* ─── Banner de error ─── */
function ErrorBanner({ mensaje, onCerrar }) {
  if (!mensaje) return null;

  return (
    <div className="chat-error" role="alert">
      <AlertCircle size={18} aria-hidden="true" />
      <span>{mensaje}</span>
      <button type="button" onClick={onCerrar} aria-label="Cerrar">
        <X size={18} aria-hidden="true" />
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
    <div className="chat-layout">
      <ChatHeader onMenuClick={() => setIsSidebarOpen(true)} />
      <div className="flex flex-1 min-h-0 relative">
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
        <main className="chat-main">
          {user?.reduced_mobility && (
            <div className="accessibility-notice" id="accessibility-badge">
              <Accessibility size={18} aria-hidden="true" />
              <span>Movilidad reducida activa: se priorizan rutas accesibles</span>
            </div>
          )}

          <ErrorBanner mensaje={error} onCerrar={() => setError(null)} />

          <ChatMessages mensajes={mensajes} cargando={cargando} onSuggestionClick={enviarMensaje} token={token} sessionId={currentSessionId} />
          <MessageInput onEnviar={enviarMensaje} deshabilitado={cargando} />
        </main>
      </div>
    </div>
  );
}
