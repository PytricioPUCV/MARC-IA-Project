import { useState, useEffect } from 'react';
import { apiFetch } from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * AdminDocView — Muestra el contenido de un documento Markdown.
 * Incluye botones para Editar, Eliminar y Volver.
 */
export default function AdminDocView({ doc, token, onBack, onEdit, onDeleted }) {
  const [content, setContent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const fetchContent = async () => {
      setLoading(true);
      setError(null);
      try {
        const path = encodeURIComponent(doc.path);
        const res = await apiFetch(`${API_BASE}/api/admin/documents/${path}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || 'Error al cargar documento');
        }
        const data = await res.json();
        setContent(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchContent();
  }, [doc.path, token]);

  const handleDelete = async () => {
    if (!window.confirm(`Eliminar permanentemente "${doc.filename}"? Esta acción no se puede deshacer.`)) {
      return;
    }

    setDeleting(true);
    try {
      const path = encodeURIComponent(doc.path);
      const res = await apiFetch(`${API_BASE}/api/admin/documents/${path}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Error al eliminar documento');
      }

      onDeleted();
    } catch (err) {
      alert(err.message);
      setDeleting(false);
    }
  };

  return (
    <div>
      {/* Navegacion superior */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <button
            onClick={onBack}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line text-ink-soft hover:text-ink hover:border-link/40 text-sm transition-all cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
            </svg>
            Volver
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onEdit}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-link/10 border border-link/40 text-link text-sm font-medium hover:bg-link/10 transition-all cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
            </svg>
            Editar
          </button>
          <button
            onClick={handleDelete}
            disabled={deleting}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-danger-soft border border-danger/40 text-danger text-sm font-medium hover:bg-danger-soft transition-all disabled:opacity-50 cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
            {deleting ? 'Eliminando...' : 'Eliminar'}
          </button>
        </div>
      </div>

      {/* Info del documento */}
      <div className="mb-4 px-4 py-3 rounded-xl bg-surface border border-line">
        <h2 className="text-lg font-bold text-ink">{doc.filename}</h2>
        <div className="flex flex-wrap gap-2 mt-1.5">
          <span className="text-xs bg-link/10 text-link px-2 py-0.5 rounded-md">
            {doc.category}
          </span>
          <span className="text-xs text-ink-soft">{doc.path}</span>
        </div>
      </div>

      {/* Contenido */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <span className="w-8 h-8 border-3 border-link/40 border-t-link rounded-full animate-spin" />
          <span className="ml-3 text-ink-soft text-sm">Cargando contenido...</span>
        </div>
      )}

      {error && (
        <div className="px-4 py-3 rounded-xl bg-danger-soft border border-danger/40 text-danger text-sm">
          {error}
        </div>
      )}

      {content && (
        <div className="rounded-xl bg-surface border border-line overflow-hidden">
          <div className="px-4 py-2 bg-canvas border-b border-line flex items-center justify-between">
            <span className="text-xs text-ink-soft">Contenido Markdown ({content.content.length} caracteres)</span>
          </div>
          <pre className="p-4 text-sm text-ink font-mono leading-relaxed whitespace-pre-wrap overflow-x-auto max-h-[70vh] overflow-y-auto">
            {content.content}
          </pre>
        </div>
      )}
    </div>
  );
}
