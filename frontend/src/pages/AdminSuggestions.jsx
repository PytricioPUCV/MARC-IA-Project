import { useState, useEffect, useCallback } from 'react';
import { Loader2, CheckCircle, Clock } from 'lucide-react';
import { apiFetch } from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export default function AdminSuggestions({ token }) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState(null);

  const fetchSuggestions = useCallback(() => (
    apiFetch(`${API_BASE}/api/admin/suggestions/pending`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Error al cargar sugerencias');
        setSuggestions(await res.json());
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  ), [token]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const handleApprove = async (id) => {
    if (!window.confirm('¿Confirmas que deseas aprobar esta sugerencia y sincronizarla con la base de conocimiento?')) return;

    setApprovingId(id);
    try {
      const res = await apiFetch(`${API_BASE}/api/admin/suggestions/${id}/approve`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!res.ok) throw new Error('Error al aprobar sugerencia y sincronizar base de conocimiento');
      
      showToast('Sugerencia aprobada y sincronizada con la base de conocimiento', 'success');
      
      // Remove from list
      setSuggestions(prev => prev.filter(s => s.id !== id));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setApprovingId(null);
    }
  };

  const handleReject = async (id) => {
    if (!window.confirm('¿Confirmas que deseas rechazar esta sugerencia? No se añadirá a la base de conocimiento.')) return;

    setRejectingId(id);
    try {
      const res = await apiFetch(`${API_BASE}/api/admin/suggestions/${id}/reject`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!res.ok) throw new Error('Error al rechazar sugerencia');
      
      showToast('Sugerencia rechazada correctamente', 'success');
      
      // Remove from list
      setSuggestions(prev => prev.filter(s => s.id !== id));
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setRejectingId(null);
    }
  };

  const showToast = (message, type) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="animate-spin text-link" size={32} />
      </div>
    );
  }

  if (error) {
    return <div className="text-danger p-4 bg-danger-soft rounded-xl border border-danger/40">Error: {error}</div>;
  }

  return (
    <div className="space-y-4 relative">
      
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border animate-[slide-up_0.3s_ease-out] ${
          toast.type === 'success' 
            ? 'bg-success-soft border-success/40 text-success' 
            : 'bg-danger-soft border-danger/40 text-danger'
        }`}>
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}

      <h2 className="text-xl font-bold text-ink flex items-center gap-2 mb-6">
        <Clock className="text-link" size={24} />
        Sugerencias Pendientes
      </h2>

      {suggestions.length === 0 ? (
        <div className="bg-surface border border-line rounded-xl p-8 text-center">
          <CheckCircle className="mx-auto text-ink-soft mb-3 opacity-50" size={48} />
          <p className="text-ink-soft">No hay sugerencias pendientes de revisión.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {suggestions.map((sug) => (
            <div key={sug.id} className="bg-surface border border-line rounded-xl p-5 shadow-sm hover:border-link/40 transition-colors flex flex-col h-full">
              <div className="flex justify-between items-start mb-3">
                <h3 className="font-semibold text-ink text-lg break-words flex-1 pr-4">{sug.title}</h3>
                <span className="px-2.5 py-1 bg-warning-soft border border-warning/40 text-warning text-xs rounded-full whitespace-nowrap">
                  {sug.status}
                </span>
              </div>
              <p className="text-ink-soft text-sm flex-1 whitespace-pre-wrap mb-4">
                {sug.description}
              </p>
              <div className="flex items-center justify-between mt-auto pt-4 border-t border-line">
                <div className="text-xs text-ink-soft">
                  <p>{sug.user_email || 'Usuario anónimo'}</p>
                  <p>{new Date(sug.created_at).toLocaleString('es-CL')}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleReject(sug.id)}
                    disabled={rejectingId === sug.id || approvingId === sug.id}
                    className={`px-4 py-2 bg-danger-soft border border-danger/40 hover:bg-danger-soft hover:border-danger/40 text-danger text-sm font-medium rounded-lg transition-colors cursor-pointer flex items-center gap-2 ${(rejectingId === sug.id || approvingId === sug.id) ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    {rejectingId === sug.id ? (
                      <>
                        <Loader2 className="animate-spin" size={16} />
                        Rechazando...
                      </>
                    ) : (
                      'Rechazar'
                    )}
                  </button>
                  <button
                    onClick={() => handleApprove(sug.id)}
                    disabled={approvingId === sug.id || rejectingId === sug.id}
                    className={`px-4 py-2 bg-link/10 border border-link/40 hover:bg-link/10 hover:border-link/40 text-link text-sm font-medium rounded-lg transition-colors cursor-pointer flex items-center gap-2 ${(approvingId === sug.id || rejectingId === sug.id) ? 'opacity-70 cursor-not-allowed' : ''}`}
                  >
                    {approvingId === sug.id ? (
                      <>
                        <Loader2 className="animate-spin" size={16} />
                        Sincronizando...
                      </>
                    ) : (
                      'Validar'
                    )}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
