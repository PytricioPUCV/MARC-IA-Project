import { Plus, MessageSquare, Trash2, Loader2, ChevronLeft, ChevronRight, Lightbulb } from 'lucide-react';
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
          className="fixed inset-0 bg-black/50 z-20 md:hidden"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-30 w-64 bg-marc-surface-card border-r border-marc-border/50 flex flex-col transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        <div className="p-4 border-b border-marc-border/50 flex items-center justify-between">
          <button
            onClick={onNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-marc-primary/10 border border-marc-primary/30 text-marc-primary hover:bg-marc-primary/20 hover:border-marc-primary/50 transition-all duration-200 font-medium"
          >
            <Plus size={18} />
            <span>Nuevo Chat</span>
          </button>
          
          <button 
            className="ml-2 md:hidden p-2 text-marc-text-muted hover:text-white"
            onClick={() => setIsOpen(false)}
          >
            <ChevronLeft size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {loadingSessions ? (
            <div className="flex justify-center p-4 text-marc-text-muted">
              <Loader2 size={24} className="animate-spin" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="text-center p-4 text-sm text-marc-text-muted">
              No hay conversaciones anteriores.
            </div>
          ) : (
            sessions.map((session) => (
              <div
                key={session.id}
                onClick={() => onSelectSession(session.id)}
                className={`group flex items-center gap-3 w-full p-3 rounded-xl cursor-pointer transition-all duration-200 ${
                  currentSessionId === session.id
                    ? 'bg-marc-primary/20 border border-marc-primary/40 text-white'
                    : 'bg-transparent border border-transparent text-marc-text-muted hover:bg-marc-surface-card/60 hover:border-marc-border/50 hover:text-white'
                }`}
              >
                <MessageSquare size={16} className={currentSessionId === session.id ? 'text-marc-primary' : 'text-marc-text-muted'} />
                <span className="flex-1 text-sm truncate text-left">
                  {session.title || 'Nueva conversación'}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteSession(session.id);
                  }}
                  className={`p-1.5 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500/20 hover:text-red-400 ${
                    currentSessionId === session.id ? 'text-white/70' : 'text-marc-text-muted'
                  }`}
                  aria-label="Eliminar chat"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-marc-border/50">
          <Link
            to="/suggestions"
            className="flex items-center gap-3 w-full p-3 rounded-xl bg-transparent border border-transparent text-marc-text-muted hover:bg-marc-surface-card/60 hover:border-marc-border/50 hover:text-white transition-all duration-200"
          >
            <Lightbulb size={16} />
            <span className="flex-1 text-sm text-left">Sugerencias y Reportes</span>
          </Link>
        </div>
      </aside>

    </>
  );
}
