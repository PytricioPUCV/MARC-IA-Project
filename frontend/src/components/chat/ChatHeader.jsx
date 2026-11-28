import { Menu } from 'lucide-react';
import Logo from '../Logo';
import ThemeToggle from '../ThemeToggle';
import UserMenu from './UserMenu';

export default function ChatHeader({ onMenuClick }) {
  return (
    <header className="chat-header">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onMenuClick}
          className="md:hidden inline-grid place-items-center w-11 h-11 -ml-2 rounded-md text-ink hover:bg-surface cursor-pointer"
          aria-label="Abrir conversaciones"
        >
          <Menu size={22} aria-hidden="true" />
        </button>
        <Logo responsive />
      </div>

      <div className="flex items-center gap-1 sm:gap-2">
        <ThemeToggle />
        <UserMenu />
      </div>
    </header>
  );
}
