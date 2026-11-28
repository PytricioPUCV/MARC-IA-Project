import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Brain, X, ArrowRight, Building2, Server, Database,
  CheckCircle, Shield, Zap, Users, ChevronRight,
  Sparkles, Mail, Phone, User, Landmark, Loader2
} from 'lucide-react';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/* ─── Plan Data ─── */
const PLANS = [
  {
    id: 'pequeño',
    name: 'Plan Pequeño',
    icon: Server,
    description: 'Orientado a instituciones con bajo volumen documental.',
    tagline: 'Ideal para comenzar',
    features: [
      'Capacidad reducida de almacenamiento RAG',
      'Hasta 50 documentos indexados',
      'Soporte por correo electrónico',
      'Actualizaciones mensuales de la base de conocimiento',
      '1 usuario administrador',
    ],
    color: 'from-blue-400 to-cyan-400',
    colorMuted: 'blue',
    glowClass: 'shadow-blue-500/20',
  },
  {
    id: 'mediano',
    name: 'Plan Mediano',
    icon: Database,
    description: 'Orientado a instituciones con volumen documental intermedio.',
    tagline: 'Más popular',
    featured: true,
    features: [
      'Capacidad media de almacenamiento RAG',
      'Hasta 100 documentos indexados',
      'Soporte prioritario por correo y chat',
      'Actualizaciones semanales de la base de conocimiento',
      'Hasta 5 usuarios administradores',
      'Analíticas de uso básicas',
    ],
    color: 'from-marc-primary to-marc-accent',
    colorMuted: 'marc-primary',
    glowClass: 'shadow-marc-primary/30',
  },
  {
    id: 'alto',
    name: 'Plan Alto',
    icon: Building2,
    description: 'Orientado a instituciones con alto volumen documental.',
    tagline: 'Máxima capacidad',
    features: [
      'Mayor capacidad de almacenamiento RAG',
      'Hasta 500 documentos indexados',
      'Soporte dedicado 24/7',
      'Actualizaciones en tiempo real',
      'Usuarios administradores ilimitados',
      'Analíticas avanzadas y reportes',
      'Personalización de marca y dominio',
      'API de integración',
    ],
    color: 'from-amber-400 to-orange-500',
    colorMuted: 'amber',
    glowClass: 'shadow-amber-500/20',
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
        <button onClick={onClose} className="absolute top-4 right-4 text-marc-text-muted hover:text-white transition-colors cursor-pointer">
          <X size={20} />
        </button>

        {/* Header */}
        <div className="text-center mb-6">
          <div className={`inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br ${selectedPlan.color} mb-4`}>
            <selectedPlan.icon size={28} className="text-white" />
          </div>
          <h2 className="text-xl font-bold text-white">{selectedPlan.name}</h2>
          <p className="text-marc-text-muted text-sm mt-1">
            Completa tus datos para solicitar la cotización
          </p>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-start gap-2">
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
            <Shield size={14} className="text-marc-primary shrink-0" />
            <p className="text-xs text-marc-text-muted">
              Se realizará un pago simbólico de <strong className="text-white">$1.000 CLP</strong> vía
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
        </form>
      </div>
    </div>
  );
}


/* ─── Plan Card ─── */
function PlanCard({ plan, onSelect }) {
  const Icon = plan.icon;

  return (
    <div className={`plan-card ${plan.featured ? 'plan-card--featured' : ''}`}>
      {plan.featured && (
        <div className="plan-card-badge">
          <Sparkles size={12} />
          {plan.tagline}
        </div>
      )}

      <div className="plan-card-header">
        <div className={`plan-card-icon bg-gradient-to-br ${plan.color}`}>
          <Icon size={28} className="text-white" />
        </div>
        <h3 className="plan-card-title">{plan.name}</h3>
        {!plan.featured && (
          <span className="plan-card-tagline">{plan.tagline}</span>
        )}
        <p className="plan-card-desc">{plan.description}</p>
      </div>

      <ul className="plan-card-features">
        {plan.features.map((feature, i) => (
          <li key={i} className="plan-card-feature">
            <CheckCircle size={16} className="plan-card-check" />
            <span>{feature}</span>
          </li>
        ))}
      </ul>

      <button
        onClick={() => onSelect(plan)}
        className={`plan-card-btn ${plan.featured ? 'plan-card-btn--featured' : ''}`}
      >
        Solicitar cotización
        <ArrowRight size={16} />
      </button>
    </div>
  );
}


/* ═══════════════════════════════════════════
   COTIZACIÓN PAGE — Main component
   ═══════════════════════════════════════════ */
export default function CotizacionPage() {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);

  const handleSelectPlan = (plan) => {
    setSelectedPlan(plan);
    setModalOpen(true);
  };

  return (
    <div className="min-h-[100dvh] bg-marc-surface text-white overflow-x-hidden">
      {/* Navbar */}
      <nav className="sticky top-0 z-40 bg-marc-surface/90 backdrop-blur-xl border-b border-marc-border/50">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-marc-primary to-marc-accent flex items-center justify-center group-hover:shadow-lg group-hover:shadow-marc-primary/30 transition-all">
              <Brain size={22} className="text-white" />
            </div>
            <span className="text-xl font-bold text-white">MARC-<span className="text-marc-primary">IA</span></span>
          </Link>

          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="hidden sm:flex items-center gap-1.5 text-marc-text-muted hover:text-white text-sm font-medium transition-colors"
            >
              Volver al inicio
              <ChevronRight size={16} />
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="relative py-16 sm:py-24 px-4 sm:px-6">
        {/* Background */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-1/3 left-1/4 w-80 h-80 bg-marc-primary/8 rounded-full blur-3xl animate-[float_8s_ease-in-out_infinite]" />
          <div className="absolute bottom-1/4 right-1/4 w-72 h-72 bg-marc-accent/8 rounded-full blur-3xl animate-[float_10s_ease-in-out_infinite_2s]" />
        </div>

        <div className="relative max-w-4xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-marc-accent/10 border border-marc-accent/30 text-marc-accent text-sm font-medium mb-6">
            <Sparkles size={16} />
            Cotización para instituciones
          </div>

          <h1 className="text-3xl sm:text-4xl md:text-5xl font-extrabold leading-tight mb-6">
            Lleva MARC-IA a
            <span className="block bg-gradient-to-r from-marc-primary via-marc-accent-light to-pucv-gold bg-clip-text text-transparent">
              tu institución
            </span>
          </h1>

          <p className="text-base sm:text-lg text-marc-text-muted max-w-2xl mx-auto mb-4 leading-relaxed">
            Selecciona el plan que mejor se ajuste a las necesidades de tu institución.
            Tras un pago simbólico de <strong className="text-white">$1.000 CLP</strong>,
            nuestro equipo se pondrá en contacto contigo para una cotización personalizada.
          </p>

          <div className="flex items-center justify-center gap-6 text-sm text-marc-text-muted">
            <span className="flex items-center gap-1.5">
              <Shield size={14} className="text-marc-success" />
              Pago seguro
            </span>
            <span className="flex items-center gap-1.5">
              <Zap size={14} className="text-marc-primary" />
              Respuesta rápida
            </span>
            <span className="flex items-center gap-1.5">
              <Users size={14} className="text-marc-accent" />
              Soporte dedicado
            </span>
          </div>
        </div>
      </section>

      {/* Plans Grid */}
      <section className="pb-16 sm:pb-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="plan-grid">
            {PLANS.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                onSelect={handleSelectPlan}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Info Section */}
      <section className="py-16 sm:py-20 px-4 sm:px-6 bg-marc-surface-light/30">
        <div className="max-w-3xl mx-auto text-center">
          <h2 className="text-2xl sm:text-3xl font-bold text-white mb-4">¿Cómo funciona?</h2>
          <p className="text-marc-text-muted mb-10">Tres simples pasos para obtener tu cotización personalizada.</p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-marc-primary to-marc-accent flex items-center justify-center text-white text-lg font-bold mb-3 shadow-lg shadow-marc-primary/30">
                1
              </div>
              <h3 className="font-semibold text-white mb-1">Elige tu plan</h3>
              <p className="text-marc-text-muted text-sm">Selecciona el plan que mejor se adapte al volumen documental de tu institución.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-marc-primary to-marc-accent flex items-center justify-center text-white text-lg font-bold mb-3 shadow-lg shadow-marc-primary/30">
                2
              </div>
              <h3 className="font-semibold text-white mb-1">Pago simbólico</h3>
              <p className="text-marc-text-muted text-sm">Realiza un pago de $1.000 CLP para habilitar tu solicitud formal de cotización.</p>
            </div>
            <div className="flex flex-col items-center text-center p-4">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-marc-primary to-marc-accent flex items-center justify-center text-white text-lg font-bold mb-3 shadow-lg shadow-marc-primary/30">
                3
              </div>
              <h3 className="font-semibold text-white mb-1">Te contactamos</h3>
              <p className="text-marc-text-muted text-sm">Nuestro equipo te enviará una cotización personalizada y resolverá tus dudas.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-marc-border py-8 sm:py-12 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-marc-primary to-marc-accent flex items-center justify-center">
              <Brain size={16} className="text-white" />
            </div>
            <span className="font-bold text-white">MARC-<span className="text-marc-primary">IA</span></span>
          </div>
          <p className="text-marc-text-muted text-sm text-center">
            © 2026 MARC-IA — Proyecto Taller de Ingeniería de Software · Pontificia Universidad Católica de Valparaíso
          </p>
          <div className="flex items-center gap-6">
            <Link to="/" className="text-marc-text-muted hover:text-white text-sm transition-colors">Inicio</Link>
            <Link to="/cotizacion" className="text-marc-text-muted hover:text-white text-sm transition-colors">Cotización</Link>
          </div>
        </div>
      </footer>

      {/* Modal */}
      <ContactModal
        isOpen={modalOpen}
        onClose={() => { setModalOpen(false); setSelectedPlan(null); }}
        selectedPlan={selectedPlan}
      />
    </div>
  );
}
