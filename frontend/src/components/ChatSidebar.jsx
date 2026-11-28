import { Plus, Trash2, Loader2, ChevronLeft, Lightbulb } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function ChatSidebar({
  sessions,
  currentSessionId,
  loadingSessions,
  onSelectSession,
  onNewChat,
  onDeleteSession,
  isOpen,
  setIsOpen
}) {
  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-scrim z-20 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Cerrada en móvil queda invisible, para que el teclado no entre en ella. */}
      <aside className={`chat-sidebar ${isOpen ? 'chat-sidebar--open' : ''}`}>
        <div className="flex items-center gap-2">
          <button type="button" onClick={onNewChat} className="chat-new-button">
            <Plus size={18} aria-hidden="true" />
            Nuevo chat
          </button>
          <button
            type="button"
            className="md:hidden inline-grid place-items-center w-11 h-11 rounded-md text-ink cursor-pointer"
            onClick={() => setIsOpen(false)}
            aria-label="Cerrar conversaciones"
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Conversaciones" className="flex-1 min-h-0 overflow-y-auto">
          <h2 className="chat-sidebar-title">Conversaciones</h2>
          {loadingSessions ? (
            <div className="flex justify-center p-4 text-ink-soft" role="status" aria-label="Cargando conversaciones">
              <Loader2 size={24} className="animate-spin" aria-hidden="true" />
            </div>
          ) : sessions.length === 0 ? (
            <p className="p-2 text-sm text-ink-soft">No hay conversaciones anteriores.</p>
          ) : (
            <ul className="grid grid-cols-1 gap-0.5">
              {sessions.map((session) => {
                const active = currentSessionId === session.id;
                const title = session.title || 'Nueva conversación';
                return (
                  <li key={session.id} className={`chat-session ${active ? 'chat-session--active' : ''}`}>
                    <button
                      type="button"
                      className="chat-session-title"
                      aria-current={active ? 'true' : undefined}
                      title={title}
                      onClick={() => onSelectSession(session.id)}
                    >
                      {title}
                    </button>
                    <button
                      type="button"
                      className="chat-session-delete"
                      onClick={() => onDeleteSession(session.id)}
                      aria-label={`Eliminar chat: ${title}`}
                    >
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </nav>

        <div className="border-t border-line pt-3">
          <Link to="/suggestions" className="chat-sidebar-link">
            <Lightbulb size={18} aria-hidden="true" />
            Sugerencias y reportes
          </Link>
        </div>
      </aside>
    </>
  );
}
