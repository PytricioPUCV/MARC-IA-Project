import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../lib/session';
import { formatDateTime } from '../lib/format';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * AdminDocsList — Lista todos los documentos Markdown con opciones de accion.
 * Incluye formulario para subir nuevos .md.
 */
export default function AdminDocsList({ token, onView, onEdit }) {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [deletingPath, setDeletingPath] = useState(null);

  const fetchDocs = useCallback(() => (
    apiFetch(`${API_BASE}/api/admin/documents`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.detail || 'Error al cargar documentos');
        }
        setDocs(await res.json());
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  ), [token]);

  useEffect(() => {
    fetchDocs();
  }, [fetchDocs]);

  const recargar = () => {
    setLoading(true);
    setError(null);
    fetchDocs();
  };

  const handleUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith('.md')) {
      alert('Solo se permiten archivos .md');
      e.target.value = '';
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await apiFetch(`${API_BASE}/api/admin/documents`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: formData,
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Error al subir documento');
      }

      alert('Documento subido exitosamente');
      e.target.value = '';
      recargar();
    } catch (err) {
      alert(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (doc) => {
    if (!window.confirm(`Eliminar permanentemente "${doc.filename}" de la base de conocimiento?`)) {
      return;
    }

    setDeletingPath(doc.path);
    try {
      const res = await apiFetch(`${API_BASE}/api/admin/documents/${encodeURIComponent(doc.path)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.detail || 'Error al eliminar documento');
      }

      recargar();
    } catch (err) {
      alert(err.message);
    } finally {
      setDeletingPath(null);
    }
  };

  // Helper para formatear tamano
  const formatSize = (bytes) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-white">Documentos de la base de conocimiento</h2>
        <div className="relative">
          <label className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-marc-primary/15 border border-marc-primary/30 text-marc-primary text-sm font-medium hover:bg-marc-primary/25 transition-all cursor-pointer ${uploading ? 'opacity-50 pointer-events-none' : ''}`}>
            {uploading ? (
              <>
                <span className="w-4 h-4 border-2 border-marc-primary/30 border-t-marc-primary rounded-full animate-spin" />
                Subiendo...
              </>
            ) : (
              <>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" />
                </svg>
                Subir .md
              </>
            )}
            <input
              type="file"
              accept=".md"
              onChange={handleUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
        </div>
      </div>

      {/* Estado de carga */}
      {loading && (
        <div className="flex items-center justify-center py-16">
          <span className="w-8 h-8 border-3 border-marc-primary/30 border-t-marc-primary rounded-full animate-spin" />
          <span className="ml-3 text-marc-text-muted text-sm">Cargando documentos...</span>
        </div>
      )}

      {/* Error */}
      {error && !loading && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm mb-4">
          {error}
          <button onClick={recargar} className="ml-3 underline hover:no-underline">Reintentar</button>
        </div>
      )}

      {/* Sin documentos */}
      {!loading && !error && docs.length === 0 && (
        <div className="text-center py-16">
          <p className="text-marc-text-muted">No se encontraron documentos .md en la base de conocimiento.</p>
        </div>
      )}

      {/* Tabla de documentos */}
      {!loading && docs.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-marc-border">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-marc-surface-light border-b border-marc-border">
                <th className="text-left px-4 py-3 font-medium text-marc-text-muted">Nombre</th>
                <th className="text-left px-4 py-3 font-medium text-marc-text-muted hidden sm:table-cell">Categoría</th>
                <th className="text-right px-4 py-3 font-medium text-marc-text-muted hidden md:table-cell">Tamaño</th>
                <th className="text-right px-4 py-3 font-medium text-marc-text-muted hidden md:table-cell">Modificado</th>
                <th className="text-right px-4 py-3 font-medium text-marc-text-muted">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-marc-border/50">
              {docs.map((doc) => (
                <tr key={doc.path} className="hover:bg-marc-surface-light/50 transition-colors">
                  <td className="px-4 py-3 text-white">
                    <button
                      onClick={() => onView(doc)}
                      className="hover:text-marc-primary transition-colors text-left cursor-pointer"
                    >
                      {doc.filename}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-marc-text-muted hidden sm:table-cell">
                    <span className="text-xs bg-marc-primary/10 text-marc-primary/80 px-2 py-0.5 rounded-md">
                      {doc.category}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-marc-text-muted text-right hidden md:table-cell">
                    {formatSize(doc.size)}
                  </td>
                  <td className="px-4 py-3 text-marc-text-muted text-right hidden md:table-cell text-xs">
                    {formatDateTime(doc.last_modified)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => onView(doc)}
                        className="px-2.5 py-1.5 rounded-lg bg-marc-primary/10 text-marc-primary text-xs hover:bg-marc-primary/20 transition-all cursor-pointer"
                        title="Ver documento"
                      >
                        Ver
                      </button>
                      <button
                        onClick={() => onEdit(doc)}
                        className="px-2.5 py-1.5 rounded-lg bg-marc-accent/10 text-marc-accent text-xs hover:bg-marc-accent/20 transition-all cursor-pointer"
                        title="Editar documento"
                      >
                        Editar
                      </button>
                      <button
                        onClick={() => handleDelete(doc)}
                        disabled={deletingPath === doc.path}
                        className="px-2.5 py-1.5 rounded-lg bg-red-500/10 text-red-300 text-xs hover:bg-red-500/20 transition-all disabled:opacity-50 cursor-pointer"
                        title="Eliminar documento"
                      >
                        {deletingPath === doc.path ? '...' : 'Eliminar'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Upload info */}
      <p className="text-xs text-marc-text-muted/50 mt-3 text-center">
        Los documentos se almacenan en documentos/Marc-IA Base de Conocimiento/ dentro del servidor.
      </p>
    </div>
  );
}
