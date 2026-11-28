import { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ChevronDown, Home, LogOut, User } from 'lucide-react';
import { useAuth } from '../../contexts/useAuth';

/** Menú de la persona conectada: perfil, inicio y cierre de sesión. */
export default function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const button = useRef(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const alPulsarFuera = (event) => {
      if (!container.current.contains(event.target)) setOpen(false);
    };
    const alTeclear = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current.focus();
    };
    document.addEventListener('pointerdown', alPulsarFuera);
    document.addEventListener('keydown', alTeclear);
    return () => {
      document.removeEventListener('pointerdown', alPulsarFuera);
      document.removeEventListener('keydown', alTeclear);
    };
  }, [open]);

  const salir = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="user-menu" ref={container}>
      <button
        ref={button}
        type="button"
        className="user-menu-button"
        aria-label={`Menú de ${user?.name ?? 'usuario'}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((v) => !v)}
      >
        <img src={user?.picture} alt="" className="user-menu-avatar" referrerPolicy="no-referrer" />
        <span className="user-menu-name">{user?.name}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </button>

      {open && (
        <div id={panelId} className="user-menu-panel">
          <Link to="/profile" className="user-menu-item">
            <User size={18} aria-hidden="true" /> Mi perfil
          </Link>
          <Link to="/info" className="user-menu-item">
            <Home size={18} aria-hidden="true" /> Inicio
          </Link>
          <button type="button" onClick={salir} className="user-menu-item user-menu-item--last">
            <LogOut size={18} aria-hidden="true" /> Salir
          </button>
        </div>
      )}
    </div>
  );
}
