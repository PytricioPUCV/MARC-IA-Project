import { useState, useCallback } from 'react';
import { Shield } from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import AdminDocsList from './AdminDocsList';
import AdminDocView from './AdminDocView';
import AdminDocEdit from './AdminDocEdit';
import AdminAnalytics from './AdminAnalytics';
import AdminSuggestions from './AdminSuggestions';
import AdminCotizaciones from './AdminCotizaciones';
import AdminPrivacidad from './AdminPrivacidad';
import { apiFetch } from '../lib/session';
import ThemeToggle from '../components/ThemeToggle';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * AdminDashboard — Panel de administracion de MARC-IA.
 * Maneja la navegacion entre vistas: lista, ver, editar, analiticas.
 */
export default function AdminDashboard() {
  const { user, token } = useAuth();

  // Tab principal: 'documents' | 'analytics'
  const [mainTab, setMainTab] = useState('documents');

  // Estado de navegacion interna de documentos
  // view: 'list' | 'view' | 'edit'
  const [view, setView] = useState('list');
  const [currentDoc, setCurrentDoc] = useState(null);
  const [reindexing, setReindexing] = useState(false);
  const [reindexResult, setReindexResult] = useState(null);

  const navigateToView = useCallback((doc) => {
    setCurrentDoc(doc);
    setView('view');
  }, []);

  const navigateToEdit = useCallback((doc) => {
    setCurrentDoc(doc);
    setView('edit');
  }, []);

  const navigateToList = useCallback(() => {
    setCurrentDoc(null);
    setView('list');
  }, []);

  const handleReindex = async () => {
    if (!window.confirm('Se re-indexará toda la base de conocimiento en ChromaDB. Esto puede tomar varios segundos. ¿Continuar?')) {
      return;
    }

    setReindexing(true);
    setReindexResult(null);

    try {
      const res = await apiFetch(`${API_BASE}/api/admin/reindex`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Error al re-indexar');
      }

      const data = await res.json();
      setReindexResult({
        type: 'success',
        message: `Re-indexación completada: ${data.documents_count} documentos, ${data.fragments_count} fragmentos`,
      });
    } catch (err) {
      setReindexResult({
        type: 'error',
        message: err.message || 'Error al re-indexar',
      });
    } finally {
      setReindexing(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-canvas">
      {/* Header */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-4 sm:px-6 py-3 bg-surface backdrop-blur-xl border-b border-line">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 20h9" /><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
            </svg>
          </div>
          <div>
            <h1 className="text-lg font-bold text-ink">Panel Admin</h1>
            <p className="text-xs text-ink-soft">{user?.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {mainTab === 'documents' && (
            <button
              onClick={handleReindex}
              disabled={reindexing}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-link/10 border border-link/40 text-link text-sm font-medium hover:bg-link/10 transition-all disabled:opacity-50 cursor-pointer"
            >
              {reindexing ? (
                <>
                  <span className="w-4 h-4 border-2 border-link/40 border-t-link rounded-full animate-spin" />
                  Indexando...
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
                    <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                  </svg>
                  Re-indexar ChromaDB
                </>
              )}
            </button>
          )}

          <ThemeToggle />
          <a
            href="/chat"
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line text-ink-soft hover:text-ink hover:border-link/40 text-sm transition-all"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
            Ir al Chat
          </a>
        </div>
      </header>

      {/* Main Tabs */}
      <div className="admin-tabs-container">
        <div className="admin-tabs">
          <button
            onClick={() => { setMainTab('documents'); navigateToList(); }}
            className={`admin-tab ${mainTab === 'documents' ? 'admin-tab--active' : ''}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
            Documentos
          </button>
          <button
            onClick={() => setMainTab('analytics')}
            className={`admin-tab ${mainTab === 'analytics' ? 'admin-tab--active' : ''}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="20" x2="18" y2="10" />
              <line x1="12" y1="20" x2="12" y2="4" />
              <line x1="6" y1="20" x2="6" y2="14" />
            </svg>
            Analíticas
          </button>
          <button
            onClick={() => setMainTab('sugerencias')}
            className={`admin-tab ${mainTab === 'sugerencias' ? 'admin-tab--active' : ''}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
            Sugerencias
          </button>
          <button
            onClick={() => setMainTab('cotizaciones')}
            className={`admin-tab ${mainTab === 'cotizaciones' ? 'admin-tab--active' : ''}`}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="2" y="3" width="20" height="14" rx="2" />
              <line x1="8" y1="21" x2="16" y2="21" />
              <line x1="12" y1="17" x2="12" y2="21" />
            </svg>
            Cotizaciones
          </button>
          <button
            onClick={() => setMainTab('privacidad')}
            className={`admin-tab ${mainTab === 'privacidad' ? 'admin-tab--active' : ''}`}
          >
            <Shield size={16} aria-hidden="true" />
            Privacidad
          </button>
        </div>
      </div>

      {/* Reindex result banner */}
      {reindexResult && (
        <div className={`mx-4 mt-3 px-4 py-2.5 rounded-xl flex items-center gap-2.5 text-sm ${
          reindexResult.type === 'success'
            ? 'bg-success-soft border border-success/40 text-success'
            : 'bg-danger-soft border border-danger/40 text-danger'
        }`}>
          <span className="flex-1">{reindexResult.message}</span>
          <button
            onClick={() => setReindexResult(null)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}

      {/* Main content */}
      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6">
        {mainTab === 'documents' && (
          <>
            {view === 'list' && (
              <AdminDocsList
                token={token}
                onView={navigateToView}
                onEdit={navigateToEdit}
              />
            )}
            {view === 'view' && currentDoc && (
              <AdminDocView
                doc={currentDoc}
                token={token}
                onBack={navigateToList}
                onEdit={() => navigateToEdit(currentDoc)}
                onDeleted={navigateToList}
              />
            )}
            {view === 'edit' && currentDoc && (
              <AdminDocEdit
                doc={currentDoc}
                token={token}
                onBack={() => navigateToView(currentDoc)}
                onSaved={(updatedDoc) => {
                  setCurrentDoc(updatedDoc);
                  setView('view');
                }}
              />
            )}
          </>
        )}
        {mainTab === 'analytics' && (
          <AdminAnalytics token={token} />
        )}
        {mainTab === 'sugerencias' && (
          <AdminSuggestions token={token} />
        )}
        {mainTab === 'cotizaciones' && (
          <AdminCotizaciones token={token} />
        )}
        {mainTab === 'privacidad' && (
          <AdminPrivacidad token={token} />
        )}
      </main>
    </div>
  );
}
