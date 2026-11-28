import { Link } from 'react-router-dom';

/** Enlaces de privacidad para los pies de las páginas públicas. */
export default function PrivacyLinks() {
  return (
    <>
      <Link to="/privacidad" className="text-ink-soft hover:text-ink text-sm transition-colors">
        Privacidad
      </Link>
      <Link to="/privacidad/solicitud" className="text-ink-soft hover:text-ink text-sm transition-colors">
        Solicitud de privacidad
      </Link>
    </>
  );
}
