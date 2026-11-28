import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  X, ArrowRight, Building2, Server, Database,
  Shield, Mail, Phone, User, Landmark, Loader2
} from 'lucide-react';
import SiteFooter from '../components/site/SiteFooter';
import SiteHeader from '../components/site/SiteHeader';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/* ─── Plan Data ─── */
// Funciones que existen en la aplicación. Los planes solo se distinguen por el
// volumen documental al que apuntan: el código no aplica límites por plan.
const INCLUDED_FEATURES = [
  'Chat que responde a partir de los documentos de tu institución y muestra sus fuentes',
  'Panel para subir, editar y eliminar documentos',
  'Re-indexación de la base de conocimiento desde el panel',
  'Analíticas de consultas, respuestas fallidas y calificaciones',
  'Sugerencias y reportes de usuarios, con validación del administrador',
  'Acceso con cuentas Google del dominio institucional',
  'Preferencia de movilidad reducida',
];

const PLANS = [
  {
    id: 'pequeño',
    name: 'Plan Pequeño',
    icon: Server,
    description: 'Orientado a instituciones con bajo volumen documental.',
  },
  {
    id: 'mediano',
    name: 'Plan Mediano',
    icon: Database,
    description: 'Orientado a instituciones con volumen documental intermedio.',
  },
  {
    id: 'alto',
    name: 'Plan Alto',
    icon: Building2,
    description: 'Orientado a instituciones con alto volumen documental.',
  },
];

/* ─── Contact Modal ─── */
function ContactModal({ isOpen, onClose, selectedPlan }) {
  const [form, setForm] = useState({
    contact_name: '',
    contact_email: '',
    contact_institution: '',
    contact_phone: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  if (!isOpen || !selectedPlan) return null;

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch(`${API_URL}/api/cotizacion`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan_name: selectedPlan.id,
          ...form,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        // En errores de validación (422) `detail` es una lista, no un texto.
        if (Array.isArray(data.detail)) {
          throw new Error('Revisa los datos del formulario, en especial el correo electrónico.');
        }
        throw new Error(data.detail || 'Error al procesar la solicitud');
      }

      // Redirigir a Stripe Checkout
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
      } else {
        throw new Error("No se recibió la URL de pago");
      }
    } catch (err) {
      setError(err.message || 'Error de conexión');
      setLoading(false);
    }
  };

  const isValid = form.contact_name.trim().length >= 2 && form.contact_email.trim().length >= 5;

  return (
    <div className="cotizacion-modal-overlay" onClick={onClose}>
      <div
        className="cotizacion-modal"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label="Cerrar" className="absolute top-3 right-3 grid place-items-center w-11 h-11 rounded-md text-ink-soft hover:text-ink cursor-pointer">
          <X size={20} aria-hidden="true" />
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-md bg-primary mb-4">
            <selectedPlan.icon size={28} className="text-on-primary" />
          </div>
          <h2 className="text-xl font-bold text-ink">{selectedPlan.name}</h2>
          <p className="text-ink-soft text-sm mt-1">
            Completa tus datos para solicitar la cotización
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 p-3 rounded-md bg-danger-soft border border-danger/40 text-danger text-xs flex items-start gap-2">
            <Shield size={16} className="shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="cotizacion-form-group">
            <label htmlFor="cotizacion-name" className="cotizacion-label">
              <User size={14} />
              Nombre completo *
            </label>
            <input
              id="cotizacion-name"
              type="text"
              name="contact_name"
              value={form.contact_name}
              onChange={handleChange}
              placeholder="Juan Pérez"
              required
              minLength={2}
              className="cotizacion-input"
            />
          </div>

          <div className="cotizacion-form-group">
            <label htmlFor="cotizacion-email" className="cotizacion-label">
              <Mail size={14} />
              Correo electrónico *
            </label>
            <input
              id="cotizacion-email"
              type="email"
              name="contact_email"
              value={form.contact_email}
              onChange={handleChange}
              placeholder="contacto@institucion.cl"
              required
              className="cotizacion-input"
            />
          </div>

          <div className="cotizacion-form-group">
            <label htmlFor="cotizacion-institution" className="cotizacion-label">
              <Landmark size={14} />
              Institución
            </label>
            <input
              id="cotizacion-institution"
              type="text"
              name="contact_institution"
              value={form.contact_institution}
              onChange={handleChange}
              placeholder="Universidad / Organización"
              className="cotizacion-input"
            />
          </div>

          <div className="cotizacion-form-group">
            <label htmlFor="cotizacion-phone" className="cotizacion-label">
              <Phone size={14} />
              Teléfono (opcional)
            </label>
            <input
              id="cotizacion-phone"
              type="tel"
              name="contact_phone"
              value={form.contact_phone}
              onChange={handleChange}
              placeholder="+56 9 1234 5678"
              className="cotizacion-input"
            />
          </div>

          {/* Payment info */}
          <div className="cotizacion-payment-info">
            <Shield size={14} className="text-link shrink-0" />
            <p className="text-xs text-ink-soft">
              Se realizará un pago simbólico de <strong className="text-ink">$1.000 CLP</strong> vía
              Pagos Flow para habilitar tu solicitud formal. El equipo de MARC-IA te contactará
              posteriormente.
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || !isValid}
            className="cotizacion-submit-btn"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <Loader2 size={18} className="animate-spin" />
                Procesando...
              </span>
            ) : (
              <span className="flex items-center gap-2">
                Continuar al pago — $1.000 CLP
                <ArrowRight size={18} />
              </span>
            )}
          </button>

          <p className="text-xs text-ink-soft text-center">
            Guardamos estos datos para atender tu cotización.{' '}
            <Link to="/privacidad" target="_blank" className="text-link underline underline-offset-2">
              Cómo tratamos tus datos
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}


/* ═══════════════════════════════════════════
   COTIZACIÓN PAGE — Main component
   ═══════════════════════════════════════════ */
const PASOS = [
  ['Elige tu plan', 'Selecciona el plan que mejor se adapte al volumen documental de tu institución.'],
  ['Pago simbólico', 'Realiza un pago de $1.000 CLP para habilitar tu solicitud formal de cotización.'],
  ['Te contactamos', 'Nuestro equipo te enviará una cotización personalizada y resolverá tus dudas.'],
];

export default function CotizacionPage() {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  // Se llega desde el final de la portada: la página empieza arriba.
  useEffect(() => {
    document.documentElement.scrollTop = 0;
  }, []);

  const handleSelectPlan = (plan) => {
    setSelectedPlan(plan);
    setModalOpen(true);
  };

  return (
    <div className="site">
      <SiteHeader links={[{ label: 'Volver al inicio', to: '/' }]} />

      <main>
        <section className="site-wrap page-intro">
          <h1>Lleva MARC-IA a tu institución</h1>
          <p className="lead">
            Selecciona el plan que mejor se ajuste a las necesidades de tu institución. Tras un pago
            simbólico de <strong className="text-ink">$1.000 CLP</strong>, nuestro equipo se pondrá en
            contacto contigo para una cotización personalizada.
          </p>
          <p className="hero-note">Pago a través de Flow.</p>

          <ul className="directory directory--plans">
            {PLANS.map((plan) => (
              <li key={plan.id}>
                <h2>{plan.name}</h2>
                <p>{plan.description}</p>
                <button type="button" onClick={() => handleSelectPlan(plan)} className="site-btn site-btn--plain">
                  Solicitar cotización
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="site-block">
          <div className="site-wrap">
            <h2>Todos los planes incluyen</h2>
            <ul className="included">
              {INCLUDED_FEATURES.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </div>
        </section>

        <section className="site-block">
          <div className="site-wrap">
            <h2>¿Cómo funciona?</h2>
            <ol className="route">
              {PASOS.map(([titulo, detalle]) => (
                <li key={titulo}>
                  <h3>{titulo}</h3>
                  <p>{detalle}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <SiteFooter />

      {/* Modal */}
      <ContactModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setSelectedPlan(null); }}
        selectedPlan={selectedPlan}
      />
    </div>
  );
}
