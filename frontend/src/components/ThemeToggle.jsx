import { useSyncExternalStore } from 'react';
import { Moon, Sun } from 'lucide-react';
import { getTheme, setTheme, subscribeTheme } from '../lib/theme';

/** Botón de ícono para cambiar entre tema claro y oscuro. */
export default function ThemeToggle({ className = '' }) {
  const theme = useSyncExternalStore(subscribeTheme, getTheme);
  const next = theme === 'dark' ? 'light' : 'dark';
  const label = next === 'dark' ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro';
  const Icon = next === 'dark' ? Moon : Sun;

  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      aria-label={label}
      title={label}
      className={`inline-grid place-items-center w-11 h-11 shrink-0 rounded-md text-ink hover:bg-surface transition-colors cursor-pointer ${className}`}
    >
      <Icon size={20} aria-hidden="true" />
    </button>
  );
}
