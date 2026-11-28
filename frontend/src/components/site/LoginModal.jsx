import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import { AlertTriangle, LogIn, Shield, X } from 'lucide-react';
import { useAuth } from '../../contexts/useAuth';
import { useGoogleStatus } from '../../contexts/useGoogleStatus';
import Logo from '../Logo';
import TextoPrivacidad from '../TextoPrivacidad';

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
      <div className="absolute inset-0 bg-scrim" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="privacy-modal-title"
        className="relative w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-[10px] bg-raised border border-line p-6 sm:p-8 shadow-2xl animate-[slide-up_0.3s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label="Cerrar la política" className="absolute top-3 right-3 grid place-items-center w-11 h-11 rounded-md text-ink-soft hover:text-ink cursor-pointer">
          <X size={20} aria-hidden="true" />
        </button>

        <div className="flex items-center gap-3 mb-6 border-b-4 border-gold pb-4 pr-10">
          <Shield size={22} className="text-link" aria-hidden="true" />
          <h2 id="privacy-modal-title" className="text-2xl font-bold text-ink">Política de privacidad</h2>
        </div>

        <TextoPrivacidad linkTarget="_blank" />

        <div className="mt-8 pt-6 border-t border-line flex justify-end">
          <button onClick={onClose} className="site-btn site-btn--primary">
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}

/* ─── Login Modal (Google OAuth) ─── */
export default function LoginModal({ isOpen, onClose }) {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const estadoGoogle = useGoogleStatus();
  const [clicSinGoogle, setClicSinGoogle] = useState(false);
  const bloqueado = estadoGoogle === 'bloqueado';
  // Un clic hecho antes de que cargara el script se pierde: se deja volver a intentar.
  const conectando = isLoading && !bloqueado && !(clicSinGoogle && estadoGoogle === 'listo');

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
    setClicSinGoogle(estadoGoogle !== 'listo');
    setIsLoading(true);
    setError(null);
    googleLogin();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-scrim" />
      {/* Modal */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="login-modal-title"
        className="relative w-full max-w-sm max-h-[92vh] overflow-y-auto rounded-[10px] bg-raised border border-line p-6 sm:p-8 shadow-2xl animate-[slide-up_0.3s_ease-out]"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onClose} aria-label="Cerrar" className="absolute top-3 right-3 grid place-items-center w-11 h-11 rounded-md text-ink-soft hover:text-ink cursor-pointer">
          <X size={20} aria-hidden="true" />
        </button>

        <div className="text-center mb-8">
          <Logo compact className="h-16 w-16 mx-auto mb-4" />
          <h2 id="login-modal-title" className="text-2xl font-bold text-ink">Bienvenido a MARC-IA</h2>
          <p className="text-ink-soft mt-2 text-sm">Accede con tu cuenta institucional Google de la PUCV</p>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-4 flex items-start gap-2 p-3 rounded-md bg-danger-soft border border-danger/40 text-danger text-xs">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" />
            <p>{error}</p>
          </div>
        )}

        {/* Terms and conditions checkbox */}
        <div className="mb-6 flex items-start gap-3 bg-canvas p-4 rounded-md border border-line">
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
              className="text-left text-link hover:text-link font-medium underline decoration-link underline-offset-2 transition-colors cursor-pointer"
            >
              Política de Privacidad y Tratamiento de Datos
            </button>{' '}
            incluyendo mis datos personales y sensibles (Ley N° 21.719).
          </label>
        </div>

        <p className="-mt-3 mb-6 text-xs text-ink-soft">
          ¿No la aceptas o tienes una consulta sobre tus datos?{' '}
          <Link to="/privacidad/solicitud" target="_blank" className="text-link font-medium underline underline-offset-2">
            Envía una solicitud de privacidad
          </Link>
          , sin iniciar sesión.
        </p>

        {bloqueado && (
          <div id="google-bloqueado" role="alert" className="mb-4 flex items-start gap-2 p-3 rounded-md bg-warning-soft border border-warning/40 text-warning text-xs leading-relaxed">
            <AlertTriangle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
            <p>
              No pudimos cargar el inicio de sesión de Google. Puede estar bloqueándolo una extensión,
              tu navegador (por ejemplo, Brave Shields) o tu red. Permite{' '}
              <strong>accounts.google.com</strong> y recarga la página.
            </p>
          </div>
        )}

        {/* Google OAuth Button */}
        <button
          onClick={handleGoogleLogin}
          disabled={conectando || !termsAccepted || bloqueado}
          aria-describedby={bloqueado ? 'google-bloqueado' : undefined}
          className={`w-full flex items-center justify-center gap-3 px-6 py-3.5 rounded-md font-bold text-sm ${!termsAccepted || bloqueado
            ? 'bg-surface text-ink-soft border border-line cursor-not-allowed opacity-70'
            : 'bg-google text-google-ink border border-line-strong hover:bg-google-hover cursor-pointer'
            }`}
        >
          {conectando ? (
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
