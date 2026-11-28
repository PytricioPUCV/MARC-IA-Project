import { useState, useEffect } from 'react';
import { apiFetch } from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * AdminDocEdit — Editor inline de documentos Markdown.
 * Carga el contenido actual, permite editarlo y guardarlo.
 */
export default function AdminDocEdit({ doc, token, onBack, onSaved }) {
  const [content, setContent] = useState('');
  const [originalContent, setOriginalContent] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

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
        setContent(data.content);
        setOriginalContent(data.content);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    fetchContent();
  }, [doc.path, token]);

  const handleSave = async () => {
    if (content === originalContent) {
      onBack();
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const path = encodeURIComponent(doc.path);
      const res = await apiFetch(`${API_BASE}/api/admin/documents/${path}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Error al guardar documento');
      }

      const updatedDoc = { ...doc };
      onSaved(updatedDoc);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const hasChanges = content !== originalContent;

  return (
    <div>
      {/* Navegacion superior */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-marc-border/50 text-marc-text-muted hover:text-white hover:border-marc-primary/40 text-sm transition-all cursor-pointer"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <line x1="19" y1="12" x2="5" y2="12" /><polyline points="12 19 5 12 12 5" />
          </svg>
          Cancelar
        </button>

        <button
          onClick={handleSave}
          disabled={saving || (!hasChanges && !loading)}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-all cursor-pointer ${
            hasChanges
              ? 'bg-marc-primary/15 border border-marc-primary/30 text-marc-primary hover:bg-marc-primary/25'
              : 'bg-marc-surface border border-marc-border/50 text-marc-text-muted cursor-default'
          }`}
        >
          {saving ? (
            <>
              <span className="w-4 h-4 border-2 border-marc-primary/30 border-t-marc-primary rounded-full animate-spin" />
              Guardando...
            </>
          ) : (
            <>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                <polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" />
              </svg>
              {hasChanges ? 'Guardar cambios' : 'Sin cambios'}
            </>
          )}
        </button>
      </div>

      {/* Info del documento */}
      <div className="mb-4 px-4 py-3 rounded-xl bg-marc-surface-light border border-marc-border">
        <h2 className="text-lg font-bold text-white">Editando: {doc.filename}</h2>
        <p className="text-xs text-marc-text-muted mt-1">{doc.path}</p>
      </div>

      {/* Error */}
      {error && (
        <div className="mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
          {error}
        </div>
      )}

      {/* Editor */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <span className="w-8 h-8 border-3 border-marc-primary/30 border-t-marc-primary rounded-full animate-spin" />
          <span className="ml-3 text-marc-text-muted text-sm">Cargando contenido...</span>
        </div>
      ) : (
        <div className="rounded-xl bg-marc-surface-light border border-marc-border overflow-hidden">
          <div className="px-4 py-2 bg-marc-surface/50 border-b border-marc-border flex items-center justify-between">
            <span className="text-xs text-marc-text-muted">
              Editor Markdown ({content.length} caracteres)
              {hasChanges && (
                <span className="ml-2 text-marc-accent">(sin guardar)</span>
              )}
            </span>
          </div>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full p-4 bg-transparent text-sm text-marc-text font-mono leading-relaxed resize-none outline-none min-h-[60vh]"
            spellCheck="false"
            placeholder="Contenido Markdown del documento..."
          />
        </div>
      )}

      {/* Barra inferior */}
      <div className="mt-4 flex items-center justify-between">
        <p className="text-xs text-marc-text-muted/50">
          Edita el contenido Markdown directamente. Los cambios se guardan en el servidor.
        </p>
        <button
          onClick={handleSave}
          disabled={saving || !hasChanges}
          className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
            hasChanges
              ? 'bg-gradient-to-r from-marc-primary to-marc-accent text-white hover:shadow-lg hover:shadow-marc-primary/25'
              : 'bg-marc-surface border border-marc-border/50 text-marc-text-muted cursor-default'
          }`}
        >
          {saving ? 'Guardando...' : hasChanges ? 'Guardar cambios' : 'Sin cambios'}
        </button>
      </div>
    </div>
  );
}
