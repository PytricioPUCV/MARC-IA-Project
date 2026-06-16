import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Brain, CheckCircle, Clock, XCircle, AlertTriangle,
  ArrowLeft, ArrowRight, Loader2
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/* ─── Status Config ─── */
const STATUS_CONFIG = {
  approved: {
    icon: CheckCircle,
    title: '¡Solicitud registrada exitosamente!',
    description: 'Tu pago fue procesado correctamente. El equipo de MARC-IA revisará tu solicitud y se pondrá en contacto contigo a la brevedad.',
    color: 'text-marc-success',
    bgColor: 'bg-marc-success/10',
    borderColor: 'border-marc-success/30',
    iconBg: 'from-emerald-500 to-green-600',
  },
  pending: {
    icon: Clock,
    title: 'Pago en proceso',
    description: 'Tu pago está siendo procesado. Te notificaremos cuando se confirme. Tu solicitud quedará habilitada una vez aprobado el pago.',
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/30',
    iconBg: 'from-amber-400 to-orange-500',
  },
  rejected: {
    icon: XCircle,
    title: 'Pago no completado',
    description: 'El pago no pudo ser procesado. Esto puede deberse a fondos insuficientes, datos incorrectos o una cancelación. Puedes intentar nuevamente.',
    color: 'text-red-400',
    bgColor: 'bg-red-500/10',
    borderColor: 'border-red-500/30',
    iconBg: 'from-red-500 to-rose-600',
  },
  unknown: {
    icon: AlertTriangle,
    title: 'Estado desconocido',
    description: 'No pudimos determinar el estado de tu pago. Si realizaste el pago, no te preocupes: nuestro sistema lo verificará automáticamente.',
    color: 'text-marc-text-muted',
    bgColor: 'bg-marc-surface-light',
    borderColor: 'border-marc-border',
    iconBg: 'from-gray-500 to-gray-600',
  },
};


/* ═══════════════════════════════════════════
   COTIZACIÓN RESULT PAGE
   ═══════════════════════════════════════════ */
export default function CotizacionResultPage() {
  const [searchParams] = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState(null);

  const token = searchParams.get('token');
  const [status, setStatus] = useState('unknown');

  const config = STATUS_CONFIG[status] || STATUS_CONFIG.unknown;
  const StatusIcon = config.icon;

  useEffect(() => {
    const checkStatus = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`${API_URL}/api/cotizacion/status?token=${token}`);
        const data = await res.json();
        setResult(data);
        if (data.status) {
          setStatus(data.status);
        }
      } catch (err) {
        console.error('Error checking payment status:', err);
      } finally {
        setLoading(false);
      }
    };

    checkStatus();
  }, [token]);

  return (
    <div className="min-h-[100dvh] bg-marc-surface text-white flex flex-col">
      {/* Navbar */}
      <nav className="sticky top-0 z-40 bg-marc-surface/90 backdrop-blur-xl border-b border-marc-border/50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-marc-primary to-marc-accent flex items-center justify-center group-hover:shadow-lg group-hover:shadow-marc-primary/30 transition-all">
              <Brain size={22} className="text-white" />
            </div>
            <span className="text-xl font-bold text-white">MARC-<span className="text-marc-primary">IA</span></span>
          </Link>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
        <div className="w-full max-w-lg animate-[slide-up_0.5s_ease-out]">
          {loading ? (
            <div className="text-center">
              <Loader2 size={40} className="text-marc-primary animate-spin mx-auto mb-4" />
              <p className="text-marc-text-muted">Verificando estado del pago...</p>
            </div>
          ) : (
            <div className="cotizacion-result-card">
              {/* Icon */}
              <div className={`cotizacion-result-icon bg-gradient-to-br ${config.iconBg}`}>
                <StatusIcon size={36} className="text-white" />
              </div>

              {/* Title & Description */}
              <h1 className={`text-2xl sm:text-3xl font-bold mb-3 ${config.color}`}>
                {config.title}
              </h1>
              <p className="text-marc-text-muted text-sm sm:text-base leading-relaxed mb-6 max-w-md mx-auto">
                {config.description}
              </p>

              {/* Plan info if available */}
              {result?.plan_name && (
                <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full ${config.bgColor} border ${config.borderColor} text-sm font-medium mb-6`}>
                  <span className={config.color}>
                    Plan {result.plan_name.charAt(0).toUpperCase() + result.plan_name.slice(1)}
                  </span>
                </div>
              )}

              {/* Reference ID */}
              {(result?.quotation_id || token) && (
                <div className="bg-marc-surface border border-marc-border rounded-xl p-4 mb-6 text-left">
                  {result?.quotation_id && (
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="text-marc-text-muted">Referencia interna</span>
                      <span className="text-white font-mono">{result.quotation_id.slice(0, 8)}...</span>
                    </div>
                  )}
                  {token && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-marc-text-muted">Token de pago</span>
                      <span className="text-white font-mono">{token.slice(0, 16)}...</span>
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <Link
                  to="/"
                  className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl border border-marc-border text-marc-text-muted hover:text-white hover:border-marc-primary/50 text-sm font-medium transition-all"
                >
                  <ArrowLeft size={16} />
                  Volver al inicio
                </Link>

                {status === 'rejected' && (
                  <Link
                    to="/cotizacion"
                    className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-marc-primary to-marc-accent text-white text-sm font-semibold hover:shadow-lg hover:shadow-marc-primary/25 transition-all"
                  >
                    Intentar nuevamente
                    <ArrowRight size={16} />
                  </Link>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-marc-border py-6 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto text-center">
          <p className="text-marc-text-muted text-sm">
            © 2026 MARC-IA — Pontificia Universidad Católica de Valparaíso
          </p>
        </div>
      </footer>
    </div>
  );
}
