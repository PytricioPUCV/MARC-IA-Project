import { Link } from 'react-router-dom';
import Logo from '../Logo';
import ThemeToggle from '../ThemeToggle';

/**
 * Cabecera de las páginas públicas. `links` son anclas ({label, href}) o rutas
 * ({label, to}); en móvil se ocultan y quedan el logo, el tema y `children`.
 */
export default function SiteHeader({ homeHref, links = [], children }) {
  return (
    <header className="site-header">
      <div className="site-wrap">
        {homeHref ? (
          <a href={homeHref} className="shrink-0"><Logo responsive /></a>
        ) : (
          <Link to="/" className="shrink-0"><Logo responsive /></Link>
        )}

        {links.length > 0 && (
          <nav aria-label="Principal" className="site-nav">
            {links.map(({ label, href, to }) => (
              to
                ? <Link key={label} to={to}>{label}</Link>
                : <a key={label} href={href}>{label}</a>
            ))}
          </nav>
        )}

        <div className="site-actions">
          <ThemeToggle />
          {children}
        </div>
      </div>
    </header>
  );
}
