import { useState } from 'react';
import { AuthContext } from './useAuth';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/** Recupera la sesión persistida; solo es válida si están el token y el usuario. */
function leerSesionGuardada() {
  const token = localStorage.getItem('marc-ia-token');
  const user = localStorage.getItem('marc-ia-user');
  if (token && user) return { token, user: JSON.parse(user) };
  return { token: null, user: null };
}

export function AuthProvider({ children }) {
  const [sesionInicial] = useState(leerSesionGuardada);
  const [user, setUser] = useState(sesionInicial.user);
  const [token, setToken] = useState(sesionInicial.token);
  // localStorage es síncrono: la sesión ya está disponible en el primer render.
  const loading = false;

  const login = (userData, authToken) => {
    setUser(userData);
    setToken(authToken);
    localStorage.setItem('marc-ia-token', authToken);
    localStorage.setItem('marc-ia-user', JSON.stringify(userData));
  };

  /** Actualiza campos parciales del user en memoria y localStorage. */
  const updateUser = (partial) => {
    setUser((prev) => {
      const next = { ...prev, ...partial };
      localStorage.setItem('marc-ia-user', JSON.stringify(next));
      return next;
    });
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('marc-ia-token');
    localStorage.removeItem('marc-ia-user');
    localStorage.removeItem('marc-ia-accessibility');
  };

  /**
   * Elimina la cuenta del usuario en el backend (hard delete)
   * y limpia toda la sesión local.
   */
  const deleteAccount = async () => {
    const res = await fetch(`${API_BASE}/api/user/account`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      throw new Error(data.detail || 'Error al eliminar la cuenta');
    }
    logout();
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, logout, updateUser, deleteAccount }}
    >
      {children}
    </AuthContext.Provider>
  );
}
