import { createContext, useContext, useState, useEffect } from 'react';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedToken = localStorage.getItem('marc-ia-token');
    const savedUser = localStorage.getItem('marc-ia-user');
    if (savedToken && savedUser) {
      setToken(savedToken);
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, []);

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

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
