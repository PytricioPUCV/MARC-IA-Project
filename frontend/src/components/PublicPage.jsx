import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import Logo from './Logo';
import ThemeToggle from './ThemeToggle';

/** Marco de las páginas que se pueden abrir con o sin sesión. */
export default function PublicPage({ title, children }) {
  return (
    <div className="min-h-[100dvh] bg-canvas text-ink">
      <header className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 border-b border-line">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="max-w-2xl mx-auto px-4 py-6 sm:py-10">
        <Link to="/" className="inline-flex items-center gap-1 min-h-11 text-ink-soft hover:text-ink">
          <ChevronLeft size={18} aria-hidden="true" />
          Volver a MARC-IA
        </Link>
        <h1 className="text-3xl font-bold mt-2 mb-6">{title}</h1>
        {children}
      </main>
    </div>
  );
}
