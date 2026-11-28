import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  MessageSquare, Brain, BookOpen, GraduationCap, Shield, Zap,
  ChevronRight, X, Sparkles, ArrowRight, Menu,
  CheckCircle, LogIn, LogOut, AlertTriangle
} from 'lucide-react';
import { useGoogleLogin } from '@react-oauth/google';
import { useAuth } from '../contexts/useAuth';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';

/* ─── Google Icon SVG ─── */
function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59a14.5 14.5 0 0 1 0-9.18l-7.98-6.19a24.0 24.0 0 0 0 0 21.56l7.98-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  );
}

/* ─── Privacy Policy Modal ─── */
function PrivacyModal({ isOpen, onClose }) {
  if (!isOpen) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-scrim backdrop-blur-sm" />
      <div
        className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl bg-raised border border-line p-8 shadow-2xl animate-[slide-up_0.3s_ease-out] custom-scrollbar"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 text-ink-soft hover:text-ink transition-colors cursor-pointer">
          <X size={20} />
        </button>

        <div className="flex items-center gap-3 mb-6 border-b border-line pb-4">
          <div className="w-10 h-10 rounded-xl bg-surface flex items-center justify-center">
            <Shield size={20} className="text-link" />
          </div>
          <h2 className="text-2xl font-bold text-ink">Política de Privacidad</h2>
        </div>

        <div className="space-y-5 text-ink-soft text-sm leading-relaxed pr-2">
          <p className="bg-link/10 border border-link/40 p-4 rounded-xl text-link">
            En cumplimiento de la <strong>Ley N° 21.719</strong> sobre Protección de Datos Personales en Chile, y para garantizar tus derechos ARCOP, informamos los términos del tratamiento de tu información.
          </p>

          <div>
            <h3 className="text-ink font-semibold text-base mb-2 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
              1. Datos Recopilados
            </h3>
            <p>Al iniciar sesión en MARC-IA mediante Google OAuth, recopilamos tu nombre completo, correo institucional (@mail.pucv.cl) y foto de perfil. Durante el uso de la aplicación, almacenamos las consultas realizadas al asistente, las calificaciones y sugerencias que envías y configuraciones de perfil, como la preferencia de movilidad reducida.</p>
          </div>

          <div>
            <h3 className="text-ink font-semibold text-base mb-2 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
              2. Finalidad del Tratamiento
            </h3>
            <p>Tus datos se utilizan exclusivamente para:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>Entregar respuestas personalizadas mediante el motor de IA.</li>
              <li>Adaptar las indicaciones de infraestructura y rutas según tus preferencias de accesibilidad.</li>
              <li>Mejorar la calidad del servicio mediante analíticas de uso. No son anónimas: los administradores pueden ver tus consultas, calificaciones y sugerencias junto a tu correo.</li>
              <li>Garantizar el acceso exclusivo a la comunidad universitaria.</li>
            </ul>
          </div>

          <div>
            <h3 className="text-ink font-semibold text-base mb-2 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
              3. Procesamiento con un proveedor externo de IA
            </h3>
            <p>Las respuestas del chat se generan con inteligencia artificial de <strong>DeepSeek</strong> (Hangzhou DeepSeek Artificial Intelligence Co., Ltd.), un proveedor externo con sede en China. Para cada consulta, MARC-IA le envía:</p>
            <ul className="list-disc pl-5 mt-2 space-y-1">
              <li>el texto de tu pregunta;</li>
              <li>fragmentos de documentos de la base de conocimiento relacionados con ella, que pueden incluir reportes validados;</li>
              <li>si tienes activada la preferencia de movilidad reducida, una instrucción para priorizar rutas accesibles, lo que revela esa preferencia al proveedor.</li>
            </ul>
            <p className="mt-2">MARC-IA no adjunta tu nombre, correo ni foto a la consulta. Si escribes datos personales en una pregunta, también se envían, así que evita incluirlos. El tratamiento puede ocurrir fuera de Chile y se rige además por las condiciones de DeepSeek y la legislación china.</p>
          </div>

          <div>
            <h3 className="text-ink font-semibold text-base mb-2 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
              4. Derechos ARCOP
            </h3>
            <p>Como titular de los datos, tienes derecho a solicitar el <strong>Acceso, Rectificación, Cancelación, Oposición y Portabilidad</strong>. Puedes eliminar tu cuenta en cualquier momento desde tu perfil: se borran tus conversaciones, el registro de tus consultas, tus calificaciones y tus sugerencias. El texto de las sugerencias que un administrador ya aprobó permanece en la base de conocimiento, sin tu nombre ni tu correo. Las solicitudes de cotización se conservan. Para ejercer los demás derechos, envía una solicitud desde <Link to="/suggestions" target="_blank" className="text-link font-medium underline underline-offset-2">Sugerencias y reportes</Link>, disponible al iniciar sesión.</p>
          </div>

          <div>
            <h3 className="text-ink font-semibold text-base mb-2 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-primary inline-block"></span>
              5. Consentimiento Explícito
            </h3>
            <p>Al aceptar esta política en la pantalla de inicio de sesión, otorgas tu consentimiento explícito e inequívoco para el tratamiento de tus datos personales y sensibles bajo los fines aquí descritos, incluido el envío a DeepSeek del punto 3. MARC-IA no vende tu información. La comparte con terceros solo para operar el servicio: Google (inicio de sesión), DeepSeek (respuestas) y Flow (pagos de cotizaciones).</p>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t border-line flex justify-end">
          <button onClick={onClose} className="px-6 py-2.5 rounded-xl bg-primary text-on-primary font-semibold transition-all cursor-pointer">
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Login Modal (Google OAuth) ─── */
function LoginModal({ isOpen, onClose }) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

  const googleLogin = useGoogleLogin({
    onSuccess: async (tokenResponse) => {
      try {
        const res = await fetch(`${API_URL}/api/auth/google`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ access_token: tokenResponse.access_token }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.detail || 'Error al autenticar');
          setIsLoading(false);
          return;
        }
        login(data.user, data.token);
        setIsLoading(false);
        onClose();
        navigate('/chat', { replace: true });
      } catch {
        setError('Error de conexión con el servidor');
        setIsLoading(false);
      }
    },
    onError: () => {
      setError('Error al conectar con Google');
      setIsLoading(false);
    },
    onNonOAuthError: () => {
      setIsLoading(false);
    },
  });

  // Reinicia el formulario cada vez que el modal pasa a estar abierto
  // (ajuste de estado durante el render, sin efecto adicional).
  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (isOpen) {
      setError(null);
      setIsLoading(false);
      setTermsAccepted(false);
    }
  }

  if (!isOpen) return null;

  const handleGoogleLogin = () => {
    setIsLoading(true);
    setError(null);
    googleLogin();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-scrim backdrop-blur-sm" />
      {/* Modal */}
      <div
        className="relative w-full max-w-sm rounded-2xl bg-raised border border-line p-8 shadow-2xl animate-[slide-up_0.3s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} className="absolute top-4 right-4 text-ink-soft hover:text-ink transition-colors cursor-pointer">
          <X size={20} />
        </button>

        <div className="text-center mb-8">
          <Logo compact className="h-16 w-16 mx-auto mb-4" />
          <h2 className="text-2xl font-bold text-ink">Bienvenido a MARC-IA</h2>
          <p className="text-ink-soft mt-2 text-sm">Accede con tu cuenta institucional Google de la PUCV</p>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-4 flex items-start gap-2 p-3 rounded-xl bg-danger-soft border border-danger/40 text-danger text-xs">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {/* Terms and conditions checkbox */}
        <div className="mb-6 flex items-start gap-3 bg-canvas p-4 rounded-xl border border-line">
          <div className="flex items-center h-5 mt-0.5">
            <input
              id="terms"
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="w-4 h-4 rounded border-2 border-line-strong bg-canvas text-link focus:ring-link focus:ring-offset-raised cursor-pointer appearance-none checked:bg-primary checked:border-transparent relative before:content-[''] checked:before:absolute checked:before:left-1 checked:before:top-0.5 checked:before:w-1.5 checked:before:h-2.5 checked:before:border-r-2 checked:before:border-b-2 checked:before:border-on-primary checked:before:rotate-45"
            />
          </div>
          <label htmlFor="terms" className="text-xs text-ink-soft leading-relaxed cursor-pointer select-none">
            He leído y acepto explícitamente la{' '}
            <button
              type="button"
              onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPrivacyOpen(true); }}
              className="text-link hover:text-link font-medium underline decoration-link underline-offset-2 transition-colors cursor-pointer"
            >
              Política de Privacidad y Tratamiento de Datos
            </button>
            incluyendo mis datos personales y sensibles (Ley N° 21.719).
          </label>
        </div>

        {/* Google OAuth Button */}
        <button
          onClick={handleGoogleLogin}
          disabled={isLoading || !termsAccepted}
          className={`w-full flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl font-semibold text-sm transition-all duration-300 shadow-md ${!termsAccepted
            ? 'bg-surface text-ink-soft border border-line cursor-not-allowed opacity-70'
            : 'bg-google text-google-ink border border-line-strong hover:bg-google-hover cursor-pointer'
            }`}
        >
          {isLoading ? (
            <span className="inline-flex items-center gap-2">
              <span className="w-4 h-4 border-2 border-line border-t-link rounded-full animate-spin" />
              Conectando...
            </span>
          ) : (
            <>
              <GoogleIcon />
              Continuar con Google
            </>
          )}
        </button>

        {/* Info text */}
        <div className="mt-6 pt-6 border-t border-line">
          <div className="flex items-start gap-3 text-xs text-ink-soft">
            <LogIn size={16} className="text-link shrink-0 mt-0.5" />
            <p>Usa tu correo <strong className="text-ink">@mail.pucv.cl</strong> para acceder. Solo las cuentas institucionales verificadas pueden usar MARC-IA.</p>
          </div>
        </div>
      </div>

      <PrivacyModal isOpen={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </div>
  );
}

/* ─── Navbar ─── */
function Navbar({ onLogin }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 50);
    window.addEventListener('scroll', handler);
    return () => window.removeEventListener('scroll', handler);
  }, []);

  const links = [
    { label: 'Inicio', href: '#inicio' },
    { label: 'Características', href: '#caracteristicas' },
    { label: 'Cómo funciona', href: '#como-funciona' },
    { label: 'Cotización', href: '/cotizacion', isRoute: true },
  ];

  return (
    <nav className={`fixed top-0 left-0 right-0 z-40 transition-all duration-300 ${scrolled ? 'bg-canvas backdrop-blur-xl shadow-lg border-b border-line' : 'bg-transparent'}`}>
      <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
        <a href="#inicio" className="flex items-center gap-3 group">
          <Logo responsive />
        </a>

        {/* Desktop links */}
        <div className="hidden md:flex items-center gap-8">
          {links.map((l) => (
            l.isRoute ? (
              <Link key={l.href} to={l.href} className="text-link hover:text-ink transition-colors text-sm font-medium">{l.label}</Link>
            ) : (
              <a key={l.href} href={l.href} className="text-ink-soft hover:text-ink transition-colors text-sm font-medium">{l.label}</a>
            )
          ))}
          {user ? (
            <div className="flex items-center gap-3">
              <img src={user.picture} alt={user.name} className="w-8 h-8 rounded-full border-2 border-link/40" referrerPolicy="no-referrer" />
              <span className="text-ink text-sm font-medium max-w-[120px] truncate">{user.name}</span>
              <button onClick={() => { logout(); navigate('/', { replace: true }); }}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl border border-line text-ink-soft hover:text-ink hover:border-danger/40 text-sm transition-all cursor-pointer">
                <LogOut size={14} />
                Salir
              </button>
            </div>
          ) : (
            <button onClick={onLogin}
              className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold transition-all cursor-pointer">
              Iniciar Sesión
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <ThemeToggle />
          {/* Mobile menu button */}
          <button onClick={() => setMenuOpen(!menuOpen)} aria-label="Abrir menú" className="md:hidden w-11 h-11 grid place-items-center text-ink cursor-pointer">
            <Menu size={24} />
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {menuOpen && (
        <div className="md:hidden bg-surface backdrop-blur-xl border-t border-line px-6 py-4 space-y-3 animate-[slide-up_0.2s_ease-out]">
          {links.map((l) => (
            l.isRoute ? (
              <Link key={l.href} to={l.href} onClick={() => setMenuOpen(false)} className="block text-link hover:text-ink transition-colors text-sm font-medium py-2">{l.label}</Link>
            ) : (
              <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="block text-ink-soft hover:text-ink transition-colors text-sm font-medium py-2">{l.label}</a>
            )
          ))}
          {user ? (
            <div className="flex items-center gap-3 pt-2 border-t border-line">
              <img src={user.picture} alt={user.name} className="w-8 h-8 rounded-full border-2 border-link/40" referrerPolicy="no-referrer" />
              <span className="text-ink text-sm font-medium flex-1 truncate">{user.name}</span>
              <button onClick={() => { logout(); setMenuOpen(false); navigate('/', { replace: true }); }}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-line text-ink-soft hover:text-ink text-sm cursor-pointer">
                <LogOut size={14} />
                Salir
              </button>
            </div>
          ) : (
            <button onClick={() => { onLogin(); setMenuOpen(false); }}
              className="w-full py-2.5 rounded-xl bg-primary text-on-primary text-sm font-semibold cursor-pointer">
              Iniciar Sesión
            </button>
          )}
        </div>
      )}
    </nav>
  );
}

/* ─── Feature Card ─── */
function FeatureCard({ icon: Icon, title, description, delay }) {
  return (
    <div className="group p-6 rounded-2xl bg-surface border border-line hover:border-link/40 hover:bg-surface transition-all duration-500 hover:-translate-y-1"
      style={{ animationDelay: `${delay}ms` }}>
      <div className="w-12 h-12 rounded-xl bg-surface flex items-center justify-center mb-4 transition-all">
        <Icon size={24} className="text-link" />
      </div>
      <h3 className="text-lg font-semibold text-ink mb-2">{title}</h3>
      <p className="text-ink-soft text-sm leading-relaxed">{description}</p>
    </div>
  );
}

/* ─── Step Card ─── */
function StepCard({ number, title, description }) {
  return (
    <div className="relative flex flex-col items-center text-center p-6">
      <div className="w-14 h-14 rounded-full bg-primary flex items-center justify-center text-on-primary text-xl font-bold mb-4 shadow-lg">
        {number}
      </div>
      <h3 className="text-lg font-semibold text-ink mb-2">{title}</h3>
      <p className="text-ink-soft text-sm leading-relaxed">{description}</p>
    </div>
  );
}



/* ═══════════════════════════════════════════
   LANDING PAGE — Main component
   ═══════════════════════════════════════════ */
export default function LandingPage() {
  const [loginOpen, setLoginOpen] = useState(false);
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleActionClick = () => {
    if (user) {
      navigate('/chat');
    } else {
      setLoginOpen(true);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-canvas text-ink overflow-x-hidden">
      <Navbar onLogin={() => setLoginOpen(true)} />
      <LoginModal isOpen={loginOpen} onClose={() => setLoginOpen(false)} />

      {/* ── Hero Section ── */}
      <section id="inicio" className="relative min-h-[100dvh] flex items-center justify-center px-4 sm:px-6 pt-20">
        <div className="relative max-w-4xl mx-auto text-center animate-[slide-up_0.8s_ease-out]">
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-link/10 border border-link/40 text-link text-sm font-medium mb-8">
            <Sparkles size={16} />
            Potenciado con inteligencia artificial
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-7xl font-extrabold leading-tight mb-6">
            Tu asistente virtual
            <span className="block text-ink">
              institucional PUCV
            </span>
          </h1>

          <p className="text-base sm:text-lg md:text-xl text-ink-soft max-w-2xl mx-auto mb-8 sm:mb-10 leading-relaxed">
            Consulta trámites, fechas académicas, servicios y más al instante.
            MARC-IA utiliza tecnología <strong className="text-ink">RAG</strong> para entregar respuestas precisas basadas en información oficial de la PUCV.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <button onClick={handleActionClick}
              className="group w-full sm:w-auto px-8 py-4 rounded-2xl bg-primary text-on-primary font-semibold text-base sm:text-lg transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer">
              {user ? 'Ir al Chat' : 'Comenzar ahora'}
              <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
            </button>
            <a href="#caracteristicas"
              className="w-full sm:w-auto px-8 py-4 rounded-2xl border border-line text-ink-soft hover:text-ink hover:border-link/40 font-medium text-base sm:text-lg transition-all flex items-center justify-center gap-2">
              Conocer más
              <ChevronRight size={20} />
            </a>
          </div>

          {/* Hero image / chat preview */}
          <div className="mt-10 sm:mt-16 relative mx-auto max-w-lg">
            <div className="rounded-2xl bg-raised border border-line p-4 sm:p-6 shadow-2xl">
              <div className="flex items-center gap-3 mb-4 pb-4 border-b border-line">
                <Logo compact className="h-10 w-10" />
                <div>
                  <p className="text-sm font-semibold text-ink">MARC-IA</p>
                  <p className="text-xs text-success flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-success inline-block" /> En línea
                  </p>
                </div>
              </div>
              {/* Chat messages */}
              <div className="space-y-3 text-sm">
                <div className="flex justify-end">
                  <div className="bg-link/10 border border-link/40 rounded-2xl rounded-br-md px-4 py-2.5 max-w-[80%]">
                    <p className="text-ink">¿Dónde veo las fechas de inscripción de ramos?</p>
                  </div>
                </div>
                <div className="flex justify-start">
                  <div className="bg-canvas border border-line rounded-2xl rounded-bl-md px-4 py-2.5 max-w-[80%]">
                    <p className="text-ink-soft">Las fechas de cada semestre aparecen en el <strong className="text-ink">calendario académico</strong> de la PUCV. Revisa tu malla curricular antes de inscribir 📋</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Features Section ── */}
      <section id="caracteristicas" className="py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-link text-sm font-semibold uppercase tracking-wider mb-3">Características</p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-ink mb-4">Todo lo que ofrece MARC-IA</h2>
            <p className="text-ink-soft max-w-xl mx-auto">Una herramienta que hace tu vida universitaria más fácil con respuestas precisas y contextualizadas.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <FeatureCard icon={Brain} title="IA Conversacional" description="Entrega respuestas naturales y contextuales gracias a modelos de lenguaje avanzados con tecnología RAG." delay={0} />
            <FeatureCard icon={BookOpen} title="Info Académica" description="Permite consultar mallas curriculares, fechas de inscripción, calendario académico y más." delay={100} />
            <FeatureCard icon={GraduationCap} title="Orientación Estudiantil" description="Brinda guía sobre trámites, becas, servicios estudiantiles y procesos administrativos de la PUCV." delay={200} />
            <FeatureCard icon={Zap} title="Respuestas Inmediatas" description="Sin esperas ni filas: la información llega en segundos, disponible 24/7." delay={300} />
            <FeatureCard icon={Shield} title="Datos Oficiales" description="Utiliza información verificada directamente de fuentes institucionales oficiales de la PUCV." delay={400} />
            <FeatureCard icon={MessageSquare} title="Chat Intuitivo" description="Cuenta con una interfaz de chat simple y familiar. Solo pregunta como lo harías con un compañero." delay={500} />
          </div>
        </div>
      </section>

      {/* ── How it works ── */}
      <section id="como-funciona" className="py-16 sm:py-24 px-4 sm:px-6 bg-surface">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <p className="text-link text-sm font-semibold uppercase tracking-wider mb-3">Cómo funciona</p>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-bold text-ink mb-4">Es tan simple como conversar</h2>
            <p className="text-ink-soft max-w-xl mx-auto">Tres pasos para obtener la información que necesites.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-8">
            <StepCard number="1" title="Inicia sesión" description="Accede con tu cuenta institucional PUCV de forma segura y rápida." />
            <StepCard number="2" title="Haz tu pregunta" description="Escribe tu consulta en lenguaje natural, como si hablaras con un tutor." />
            <StepCard number="3" title="Obtén tu respuesta" description="MARC-IA busca en fuentes oficiales y te entrega una respuesta precisa al instante." />
          </div>
        </div>
      </section>


      {/* ── CTA Section ── */}
      <section className="py-16 sm:py-24 px-4 sm:px-6">
        <div className="max-w-3xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-link/10 border border-link/40 text-link text-sm font-medium mb-6">
            <CheckCircle size={16} />
            Hecho para la comunidad PUCV
          </div>
          <h2 className="text-2xl sm:text-3xl md:text-5xl font-bold text-ink mb-6">Ya puedes usar MARC-IA</h2>
          <p className="text-ink-soft text-base sm:text-lg mb-8 sm:mb-10 max-w-xl mx-auto">Una nueva forma de acceder a información institucional: inteligente, rápida y siempre disponible.</p>
          <button onClick={handleActionClick}
            className="group px-10 py-4 rounded-2xl bg-primary text-on-primary font-semibold text-lg transition-all duration-300 inline-flex items-center gap-2 cursor-pointer">
            {user ? 'Volver a MARC-IA' : 'Acceder a MARC-IA'}
            <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
          </button>
          <Link to="/cotizacion"
            className="group px-10 py-4 rounded-2xl border border-link/40 text-link hover:text-ink hover:border-link font-semibold text-lg transition-all duration-300 inline-flex items-center gap-2">
            Solicitar cotización
            <ChevronRight size={20} className="group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="border-t border-line py-8 sm:py-12 px-4 sm:px-6">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <Logo />
          </div>
          <p className="text-ink-soft text-sm text-center">
            © 2026 MARC-IA — Proyecto Taller de Ingeniería de Software · Pontificia Universidad Católica de Valparaíso
          </p>
          <div className="flex items-center gap-6">
            <a href="#inicio" className="text-ink-soft hover:text-ink text-sm transition-colors">Inicio</a>
            <a href="#caracteristicas" className="text-ink-soft hover:text-ink text-sm transition-colors">Características</a>
            <Link to="/cotizacion" className="text-link hover:text-ink text-sm transition-colors">Cotización</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
