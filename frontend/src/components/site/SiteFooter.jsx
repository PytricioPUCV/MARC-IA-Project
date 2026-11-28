import { Link } from 'react-router-dom';
import Logo from '../Logo';
import PrivacyLinks from '../PrivacyLinks';

const ENLACE = 'text-ink-soft hover:text-ink text-sm transition-colors';

/** Pie de las páginas públicas. */
export default function SiteFooter({ topicsAnchor }) {
  return (
    <footer className="site-footer">
      <div className="site-wrap">
        <Logo />
        <p>Proyecto de Taller de Ingeniería de Software, Pontificia Universidad Católica de Valparaíso, 2026</p>
        <nav aria-label="Pie">
          {topicsAnchor
            ? <a href={topicsAnchor} className={ENLACE}>Temas</a>
            : <Link to="/info#temas" className={ENLACE}>Temas</Link>}
          <Link to="/cotizacion" className={ENLACE}>Cotización</Link>
          <PrivacyLinks />
        </nav>
      </div>
    </footer>
  );
}
