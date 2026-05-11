import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Brain, LogOut, Send, Sparkles, Accessibility,
  MessageSquare, ChevronDown
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

/* ─── Header ─── */
function ChatHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <header className="chat-header">
      {/* Brand */}
      <div className="flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-marc-primary to-marc-accent flex items-center justify-center shadow-lg shadow-marc-primary/20">
          <Brain size={18} className="text-white" />
        </div>
        <span className="text-lg font-bold text-white hidden sm:inline">
          MARC-<span className="text-marc-primary">IA</span>
        </span>
      </div>

      {/* User controls */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-marc-surface-card/60 border border-marc-border/50">
          <img
            src={user?.picture}
            alt={user?.name}
            className="w-7 h-7 rounded-full border-2 border-marc-primary/40"
            referrerPolicy="no-referrer"
          />
          <span className="text-sm font-medium text-white max-w-[140px] truncate hidden sm:inline">
            {user?.name}
          </span>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-marc-border/50 text-marc-text-muted hover:text-red-400 hover:border-red-500/40 text-sm transition-all duration-200 cursor-pointer group"
        >
          <LogOut size={15} className="group-hover:rotate-6 transition-transform" />
          <span className="hidden sm:inline">Salir</span>
        </button>
      </div>
    </header>
  );
}

/* ─── Accessibility Toggle ─── */
function AccessibilityToggle({ enabled, onToggle }) {
  return (
    <div className="accessibility-bar">
      <div className="max-w-3xl mx-auto flex items-center justify-between gap-4 px-4 sm:px-0">
        <div className="flex items-center gap-2.5">
          <Accessibility size={16} className="text-marc-accent-light" />
          <span className="text-xs sm:text-sm text-marc-text-muted">
            ¿Tienes movilidad reducida?
          </span>
        </div>
        <button
          onClick={onToggle}
          className={`relative w-11 h-6 rounded-full transition-colors duration-300 cursor-pointer ${
            enabled
              ? 'bg-marc-accent shadow-md shadow-marc-accent/30'
              : 'bg-marc-border'
          }`}
          aria-label="Activar modo de movilidad reducida"
        >
          <span
            className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform duration-300 ${
              enabled ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>
    </div>
  );
}

/* ─── Empty State ─── */
function EmptyState() {
  const suggestions = [
    '¿Cuándo es la inscripción de ramos?',
    '¿Dónde queda la biblioteca?',
    '¿Cómo postulo a una beca?',
  ];

  return (
    <div className="flex-1 flex flex-col items-center justify-center px-4 animate-[fade-in_0.6s_ease-out]">
      <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-marc-primary/15 to-marc-accent/15 border border-marc-primary/20 flex items-center justify-center mb-6 animate-[float_6s_ease-in-out_infinite]">
        <Sparkles size={36} className="text-marc-primary" />
      </div>

      <h2 className="text-xl sm:text-2xl font-bold text-white mb-2 text-center">
        ¡Bienvenido a MARC-IA!
      </h2>
      <p className="text-marc-text-muted text-sm sm:text-base max-w-md text-center mb-8 leading-relaxed">
        Tu asistente virtual institucional. Pregúntame lo que necesites sobre la PUCV.
      </p>

      {/* Suggestion chips */}
      <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-2.5">
        {suggestions.map((s) => (
          <button
            key={s}
            className="px-4 py-2.5 rounded-xl bg-marc-surface-card/60 border border-marc-border/50 text-marc-text-muted text-sm hover:border-marc-primary/40 hover:text-white hover:bg-marc-surface-card transition-all duration-200 cursor-pointer group"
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

/* ─── Message Input Bar ─── */
function MessageInput() {
  const [message, setMessage] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!message.trim()) return;
    // TODO: Send message to backend
    setMessage('');
  };

  return (
    <div className="chat-input-area">
      <form onSubmit={handleSubmit} className="max-w-3xl mx-auto w-full">
        <div className="chat-input-container">
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Escribe tu consulta aquí…"
            className="chat-input"
            autoComplete="off"
          />
          <button
            type="submit"
            disabled={!message.trim()}
            className="chat-send-button"
            aria-label="Enviar mensaje"
          >
            <Send size={18} />
          </button>
        </div>
        <p className="text-xs text-marc-text-muted/60 text-center mt-2.5">
          MARC-IA puede cometer errores. Verifica la información importante.
        </p>
      </form>
    </div>
  );
}

/* ═══════════════════════════════════════════
   CHAT DASHBOARD — Main component
   ═══════════════════════════════════════════ */
export default function ChatDashboard() {
  const [accessibilityMode, setAccessibilityMode] = useState(() => {
    return localStorage.getItem('marc-ia-accessibility') === 'true';
  });

  const toggleAccessibility = () => {
    setAccessibilityMode((prev) => {
      const next = !prev;
      localStorage.setItem('marc-ia-accessibility', String(next));
      return next;
    });
  };

  return (
    <div className="chat-layout">
      <ChatHeader />
      <AccessibilityToggle
        enabled={accessibilityMode}
        onToggle={toggleAccessibility}
      />
      <main className="chat-main">
        <EmptyState />
        <MessageInput />
      </main>
    </div>
  );
}
