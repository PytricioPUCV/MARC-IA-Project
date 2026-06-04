import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';

/**
 * AdminRoute — Verifica que el usuario esté autenticado Y sea ADMIN.
 * Redirige a / si no está autenticado.
 * Redirige a /chat si está autenticado pero no es ADMIN.
 */
export default function AdminRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-marc-surface flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <span className="w-10 h-10 border-3 border-marc-primary/30 border-t-marc-primary rounded-full animate-spin" />
          <p className="text-marc-text-muted text-sm">Cargando sesion...</p>
        </div>
      </div>
    );
  }

  // No autenticado -> redirigir a landing
  if (!user) {
    return <Navigate to="/" replace />;
  }

  // Autenticado pero no ADMIN -> redirigir a chat
  if (user.role !== 'ADMIN') {
    return <Navigate to="/chat" replace />;
  }

  // Es ADMIN -> renderizar children
  return children;
}
