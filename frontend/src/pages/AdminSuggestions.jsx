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
        <Loader2 className="animate-spin text-marc-primary" size={32} />
      </div>
    );
  }

  if (error) {
    return <div className="text-red-400 p-4 bg-red-500/10 rounded-xl border border-red-500/30">Error: {error}</div>;
  }

  return (
    <div className="space-y-4 relative">
      
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed bottom-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border animate-[slide-up_0.3s_ease-out] ${
          toast.type === 'success' 
            ? 'bg-green-500/10 border-green-500/30 text-green-400' 
            : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}

      <h2 className="text-xl font-bold text-white flex items-center gap-2 mb-6">
        <Clock className="text-marc-primary" size={24} />
        Sugerencias Pendientes
      </h2>

      {suggestions.length === 0 ? (
        <div className="bg-marc-surface-card border border-marc-border/50 rounded-xl p-8 text-center">
          <CheckCircle className="mx-auto text-marc-text-muted mb-3 opacity-50" size={48} />
          <p className="text-marc-text-muted">No hay sugerencias pendientes de revisión.</p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {suggestions.map((sug) => (
            <div key={sug.id} className="bg-marc-surface-card border border-marc-border/50 rounded-xl p-5 shadow-sm hover:border-marc-primary/30 transition-colors flex flex-col h-full">
              <div className="flex justify-between items-start mb-3">
                <h3 className="font-semibold text-white text-lg break-words flex-1 pr-4">{sug.title}</h3>
                <span className="px-2.5 py-1 bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-xs rounded-full whitespace-nowrap">
                  {sug.status}
                </span>
              </div>
              <p className="text-marc-text-muted text-sm flex-1 whitespace-pre-wrap mb-4">
                {sug.description}
              </p>
              <div className="flex items-center justify-between mt-auto pt-4 border-t border-marc-border/30">
                <div className="text-xs text-marc-text-muted/70">
                  <p>{sug.user_email || 'Usuario anónimo'}</p>
                  <p>{new Date(sug.created_at).toLocaleString('es-CL')}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => handleReject(sug.id)}
                    disabled={rejectingId === sug.id || approvingId === sug.id}
                    className={`px-4 py-2 bg-red-500/10 border border-red-500/30 hover:bg-red-500/20 hover:border-red-500/50 text-red-400 text-sm font-medium rounded-lg transition-colors cursor-pointer flex items-center gap-2 ${(rejectingId === sug.id || approvingId === sug.id) ? 'opacity-70 cursor-not-allowed' : ''}`}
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
                    className={`px-4 py-2 bg-marc-primary/10 border border-marc-primary/30 hover:bg-marc-primary/20 hover:border-marc-primary/50 text-marc-primary text-sm font-medium rounded-lg transition-colors cursor-pointer flex items-center gap-2 ${(approvingId === sug.id || rejectingId === sug.id) ? 'opacity-70 cursor-not-allowed' : ''}`}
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
