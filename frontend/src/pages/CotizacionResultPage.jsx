import { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CheckCircle, Clock, XCircle, AlertTriangle,
  ArrowLeft, ArrowRight, Loader2
} from 'lucide-react';
import SiteFooter from '../components/site/SiteFooter';
import SiteHeader from '../components/site/SiteHeader';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/* ─── Status Config ─── */
const STATUS_CONFIG = {
  approved: {
    icon: CheckCircle,
    title: '¡Solicitud registrada exitosamente!',
    description: 'Tu pago fue procesado correctamente. El equipo de MARC-IA revisará tu solicitud y se pondrá en contacto contigo a la brevedad.',
    color: 'text-success',
    bgColor: 'bg-success-soft',
    borderColor: 'border-success/40',
    iconBg: 'bg-success',
  },
  pending: {
    icon: Clock,
    title: 'Pago en proceso',
    description: 'Tu pago está siendo procesado. Te notificaremos cuando se confirme. Tu solicitud quedará habilitada una vez aprobado el pago.',
    color: 'text-warning',
    bgColor: 'bg-warning-soft',
    borderColor: 'border-warning/40',
    iconBg: 'bg-warning',
  },
  rejected: {
    icon: XCircle,
    title: 'Pago no completado',
    description: 'El pago no pudo ser procesado. Esto puede deberse a fondos insuficientes, datos incorrectos o una cancelación. Puedes intentar nuevamente.',
    color: 'text-danger',
    bgColor: 'bg-danger-soft',
    borderColor: 'border-danger/40',
    iconBg: 'bg-danger',
  },
  unknown: {
    icon: AlertTriangle,
    title: 'Estado desconocido',
    description: 'No pudimos determinar el estado de tu pago. Si realizaste el pago, no te preocupes: nuestro sistema lo verificará automáticamente.',
    color: 'text-ink-soft',
    bgColor: 'bg-surface',
    borderColor: 'border-line',
    iconBg: 'bg-ink-soft',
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
    <div className="site flex flex-col">
      <SiteHeader />

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center px-4 sm:px-6 py-12">
        <div className="w-full max-w-lg animate-[slide-up_0.5s_ease-out]">
          {loading ? (
            <div className="text-center">
              <Loader2 size={40} className="text-link animate-spin mx-auto mb-4" />
              <p className="text-ink-soft">Verificando estado del pago...</p>
            </div>
          ) : (
            <div className="cotizacion-result-card">
              {/* Icon */}
              <div className={`cotizacion-result-icon ${config.iconBg}`}>
                <StatusIcon size={36} className="text-canvas" />
              </div>

              {/* Title & Description */}
              <h1 className={`text-2xl sm:text-3xl font-bold mb-3 ${config.color}`}>
                {config.title}
              </h1>
              <p className="text-ink-soft text-sm sm:text-base leading-relaxed mb-6 max-w-md mx-auto">
                {config.description}
              </p>

              {/* Plan info if available */}
              {result?.plan_name && (
                <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-md ${config.bgColor} border ${config.borderColor} text-sm font-medium mb-6`}>
                  <span className={config.color}>
                    Plan {result.plan_name.charAt(0).toUpperCase() + result.plan_name.slice(1)}
                  </span>
                </div>
              )}

              {/* Reference ID */}
              {(result?.quotation_id || token) && (
                <div className="bg-canvas border border-line rounded-md p-4 mb-6 text-left">
                  {result?.quotation_id && (
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="text-ink-soft">Referencia interna</span>
                      <span className="text-ink font-mono">{result.quotation_id.slice(0, 8)}...</span>
                    </div>
                  )}
                  {token && (
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-ink-soft">Token de pago</span>
                      <span className="text-ink font-mono">{token.slice(0, 16)}...</span>
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <Link
                  to="/"
                  className="site-btn site-btn--plain w-full sm:w-auto"
                >
                  <ArrowLeft size={16} />
                  Volver al inicio
                </Link>

                {status === 'rejected' && (
                  <Link
                    to="/cotizacion"
                    className="site-btn site-btn--primary w-full sm:w-auto"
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

      <SiteFooter />
    </div>
  );
}
