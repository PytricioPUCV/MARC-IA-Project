import { useState } from 'react';
import { useAuth } from '../contexts/useAuth';
import { ChevronLeft, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

export default function SuggestionsPage() {
  const { token } = useAuth();
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!title.trim() || !description.trim()) {
      showToast('Por favor completa ambos campos.', 'error');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch(`${API_BASE}/api/suggestions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ title: title.trim(), description: description.trim() })
      });

      if (!res.ok) {
        throw new Error('Error al enviar la sugerencia');
      }

      showToast('Sugerencia enviada para validación', 'success');
      setTitle('');
      setDescription('');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message, type) => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  return (
    <div className="min-h-[100dvh] bg-marc-surface text-marc-text p-4 md:p-8 flex flex-col items-center">
      
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border animate-[slide-up_0.3s_ease-out] ${
          toast.type === 'success' 
            ? 'bg-green-500/10 border-green-500/30 text-green-400' 
            : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}

      <div className="w-full max-w-2xl">
        <Link 
          to="/chat" 
          className="inline-flex items-center gap-2 text-marc-text-muted hover:text-white transition-colors mb-6"
        >
          <ChevronLeft size={18} />
          <span>Volver al chat</span>
        </Link>

        <div className="bg-marc-surface-card border border-marc-border/50 rounded-2xl p-6 md:p-8 shadow-xl">
          <h1 className="text-2xl font-bold text-white mb-2">Enviar sugerencia</h1>
          <p className="text-marc-text-muted mb-6 text-sm">
            Ayúdanos a mejorar. Reporta novedades o averías, o danos sugerencias sobre cómo podemos mejorar MARC-IA y la universidad.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-marc-text-muted mb-1.5">
                Título
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={50}
                placeholder="Ej. Ascensor malo"
                className="w-full bg-marc-surface border border-marc-border/50 rounded-xl px-4 py-2.5 text-white placeholder-marc-text-muted/50 focus:outline-none focus:border-marc-primary/50 focus:ring-1 focus:ring-marc-primary/50 transition-all"
                disabled={loading}
              />
              <div className="text-right text-xs text-marc-text-muted/70 mt-1">
                {title.length}/50
              </div>
            </div>

            <div>
              <label htmlFor="description" className="block text-sm font-medium text-marc-text-muted mb-1.5">
                Descripción
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={300}
                rows={5}
                placeholder="Ej. El ascensor del edificio C no funciona"
                className="w-full bg-marc-surface border border-marc-border/50 rounded-xl px-4 py-2.5 text-white placeholder-marc-text-muted/50 focus:outline-none focus:border-marc-primary/50 focus:ring-1 focus:ring-marc-primary/50 transition-all resize-none"
                disabled={loading}
              />
              <div className="text-right text-xs text-marc-text-muted/70 mt-1">
                {description.length}/300
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !title.trim() || !description.trim()}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-marc-primary to-marc-accent text-white font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <Send size={18} />
                  <span>Enviar Sugerencia</span>
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
