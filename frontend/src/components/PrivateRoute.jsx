import { Navigate } from 'react-router-dom';
import { useAuth } from '../contexts/useAuth';

/**
 * PrivateRoute — Wraps protected routes.
 * Redirects to Landing (/) if the user is not authenticated.
 * Shows nothing while the auth state is loading from localStorage.
 */
export default function PrivateRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <span className="w-10 h-10 border-3 border-link/40 border-t-link rounded-full animate-spin" />
          <p className="text-ink-soft text-sm">Cargando sesión…</p>
        </div>
      </div>
    );
  }

  return user ? children : <Navigate to="/" replace />;
}
