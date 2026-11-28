import { useState } from 'react';
import { Link } from 'react-router-dom';
import PublicPage from '../components/PublicPage';
import { useAuth } from '../contexts/useAuth';
import { LARGO_MAXIMO, LARGO_MINIMO, TIPOS_SOLICITUD } from '../lib/privacy';
import { apiFetch } from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const CAMPO = 'w-full min-h-11 bg-canvas border-2 border-line-strong rounded-md px-3 py-2 text-ink read-only:bg-surface';
const FALLO = 'No pudimos enviar tu solicitud. Inténtalo de nuevo en unos minutos.';

function mensajeDeError(status) {
  if (status === 429) return 'Se alcanzó el límite de solicitudes. Inténtalo de nuevo más tarde.';
  if (status === 422) return 'Revisa el correo y la descripción.';
  return FALLO;
}

/** Formulario para ejercer derechos sobre datos personales, con o sin cuenta. */
export default function PrivacyRequestPage() {
  const { user, token } = useAuth();
  const [typedEmail, setTypedEmail] = useState('');
  const [type, setType] = useState('');
  const [description, setDescription] = useState('');
  const [website, setWebsite] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [sentTo, setSentTo] = useState(null);

  const email = user?.email ?? typedEmail.trim();
  const complete = email && type && description.trim().length >= LARGO_MINIMO;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!complete || sending) return;
    setSending(true);
    setError(null);

    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      const response = await apiFetch(`${API_BASE}/api/privacy-requests`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          contact_email: email,
          request_type: type,
          description: description.trim(),
          website,
        }),
      });
      if (response.ok) setSentTo(email);
      else setError(mensajeDeError(response.status));
    } catch {
      setError(FALLO);
    } finally {
      setSending(false);
    }
  };

  if (sentTo) {
    return (
      <PublicPage title="Solicitud recibida">
        <p role="status">
          Un administrador revisará tu solicitud y responderá a <strong>{sentTo}</strong>. No se
          envía un correo automático de confirmación.
        </p>
      </PublicPage>
    );
  }

  return (
    <PublicPage title="Solicitud de privacidad">
      <p className="mb-2">
        Úsala para ejercer tus derechos sobre tus datos personales. No necesitas una cuenta.
      </p>
      <p className="mb-6 text-sm text-ink-soft">
        Solo la ven los administradores de MARC-IA: no se publica ni se envía a la IA. Antes de
        entregar o borrar datos pueden pedirte que confirmes tu identidad.{' '}
        <Link to="/privacidad" className="text-link underline underline-offset-2">
          Política de privacidad
        </Link>
      </p>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="privacy-email" className="block font-bold mb-1">Tu correo</label>
          <input
            id="privacy-email"
            type="email"
            required
            maxLength={255}
            autoComplete="email"
            value={user?.email ?? typedEmail}
            readOnly={Boolean(user)}
            onChange={(e) => setTypedEmail(e.target.value)}
            className={CAMPO}
          />
          {user && <p className="mt-1 text-sm text-ink-soft">Es el correo de tu cuenta.</p>}
        </div>

        <div>
          <label htmlFor="privacy-type" className="block font-bold mb-1">Qué necesitas</label>
          <select
            id="privacy-type"
            required
            value={type}
            onChange={(e) => setType(e.target.value)}
            className={CAMPO}
          >
            <option value="" disabled>Elige una opción</option>
            {Object.entries(TIPOS_SOLICITUD).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="privacy-description" className="block font-bold mb-1">Describe tu solicitud</label>
          <textarea
            id="privacy-description"
            required
            rows={8}
            minLength={LARGO_MINIMO}
            maxLength={LARGO_MAXIMO}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            aria-describedby="privacy-description-help"
            className={CAMPO}
          />
          <p id="privacy-description-help" className="mt-1 flex justify-between gap-4 text-sm text-ink-soft">
            <span>Mínimo {LARGO_MINIMO} caracteres. No incluyas contraseñas.</span>
            <span>{description.length}/{LARGO_MAXIMO}</span>
          </p>
        </div>

        {/* Campo trampa contra envíos automáticos: fuera de la vista y del teclado. */}
        <div className="absolute -left-[10000px]" aria-hidden="true">
          <label htmlFor="privacy-website">No completes este campo</label>
          <input
            id="privacy-website"
            type="text"
            tabIndex={-1}
            autoComplete="off"
            value={website}
            onChange={(e) => setWebsite(e.target.value)}
          />
        </div>

        {error && (
          <p role="alert" className="rounded-md bg-danger-soft text-danger px-3 py-2">{error}</p>
        )}

        <button
          type="submit"
          disabled={!complete || sending}
          className="w-full min-h-12 rounded-md bg-primary text-on-primary font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {sending ? 'Enviando…' : 'Enviar solicitud'}
        </button>
      </form>
    </PublicPage>
  );
}
