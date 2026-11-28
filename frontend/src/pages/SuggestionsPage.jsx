import { useState } from 'react';
import { useAuth } from '../contexts/useAuth';
import { ChevronLeft, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../lib/session';
import ThemeToggle from '../components/ThemeToggle';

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
    <div className="min-h-[100dvh] bg-canvas text-ink p-4 md:p-8 flex flex-col items-center">
      
      {/* Toast Notification */}
      {toast && (
        <div className={`fixed top-4 right-4 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-lg border animate-[slide-up_0.3s_ease-out] ${
          toast.type === 'success' 
            ? 'bg-success-soft border-success/40 text-success' 
            : 'bg-danger-soft border-danger/40 text-danger'
        }`}>
          {toast.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span className="text-sm font-medium">{toast.message}</span>
        </div>
      )}

      <div className="w-full max-w-2xl">
        <div className="flex items-center justify-between gap-4 mb-6">
        <Link 
          to="/chat" 
          className="inline-flex items-center gap-2 text-ink-soft hover:text-ink transition-colors"
        >
          <ChevronLeft size={18} />
          <span>Volver al chat</span>
        </Link>
          <ThemeToggle />
        </div>

        <div className="bg-surface border border-line rounded-2xl p-6 md:p-8 shadow-xl">
          <h1 className="text-2xl font-bold text-ink mb-2">Enviar sugerencia</h1>
          <p className="text-ink-soft mb-6 text-sm">
            Ayúdanos a mejorar. Reporta novedades o averías, o danos sugerencias sobre cómo podemos mejorar MARC-IA y la universidad.
          </p>
          <p className="-mt-4 mb-6 text-sm text-ink-soft">
            Las sugerencias aprobadas se publican en la base de conocimiento. Para algo sobre tus datos personales, usa la{' '}
            <Link to="/privacidad/solicitud" className="text-link underline underline-offset-2">solicitud de privacidad</Link>.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="title" className="block text-sm font-medium text-ink-soft mb-1.5">
                Título
              </label>
              <input
                id="title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={50}
                placeholder="Ej. Ascensor malo"
                className="w-full bg-canvas border border-line-strong rounded-xl px-4 py-2.5 text-ink placeholder-ink-soft focus:outline-none focus:border-link/40 focus:ring-1 focus:ring-link transition-all"
                disabled={loading}
              />
              <div className="text-right text-xs text-ink-soft mt-1">
                {title.length}/50
              </div>
            </div>

            <div>
              <label htmlFor="description" className="block text-sm font-medium text-ink-soft mb-1.5">
                Descripción
              </label>
              <textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={300}
                rows={5}
                placeholder="Ej. El ascensor del edificio C no funciona"
                className="w-full bg-canvas border border-line-strong rounded-xl px-4 py-2.5 text-ink placeholder-ink-soft focus:outline-none focus:border-link/40 focus:ring-1 focus:ring-link transition-all resize-none"
                disabled={loading}
              />
              <div className="text-right text-xs text-ink-soft mt-1">
                {description.length}/300
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !title.trim() || !description.trim()}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-primary text-on-primary font-medium hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-on-primary/30 border-t-on-primary rounded-full animate-spin" />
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
