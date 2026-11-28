import { useCallback, useEffect, useState } from 'react';
import { AuthContext } from './useAuth';
import {
  ACCESSIBILITY_KEY, SESSION_REJECTED_EVENT, TOKEN_KEY, USER_KEY,
  apiFetch, isTokenExpired, tokenExpiresAt,
} from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Mayor espera que admite setTimeout (unos 24 días).
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

function borrarSesionGuardada() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem(ACCESSIBILITY_KEY);
}

/**
 * Recupera la sesión persistida. Solo es válida si están el token y el usuario
 * y el token no ha vencido; en otro caso se borra.
 */
function leerSesionGuardada() {
  const token = localStorage.getItem(TOKEN_KEY);
  const user = localStorage.getItem(USER_KEY);
  if (token && user && !isTokenExpired(token)) {
    return { token, user: JSON.parse(user) };
  }
  if (token || user) borrarSesionGuardada();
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
    localStorage.setItem(TOKEN_KEY, authToken);
    localStorage.setItem(USER_KEY, JSON.stringify(userData));
  };

  /** Actualiza campos parciales del user en memoria y localStorage. */
  const updateUser = (partial) => {
    setUser((prev) => {
      const next = { ...prev, ...partial };
      localStorage.setItem(USER_KEY, JSON.stringify(next));
      return next;
    });
  };

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    borrarSesionGuardada();
  }, []);

  // Cierra la sesión si el backend rechaza el token o cuando este vence.
  // Las rutas protegidas redirigen al inicio al quedar sin usuario.
  useEffect(() => {
    if (!token) return undefined;

    // Una respuesta atrasada de un token anterior no cierra la sesión actual.
    const alRechazar = (event) => {
      if (event.detail === token) logout();
    };
    window.addEventListener(SESSION_REJECTED_EVENT, alRechazar);

    const expiraEn = tokenExpiresAt(token);
    const espera = expiraEn === null ? null : Math.max(expiraEn - Date.now(), 0);
    const temporizador = espera !== null && espera <= MAX_TIMEOUT_MS
      ? setTimeout(logout, espera)
      : undefined;

    return () => {
      window.removeEventListener(SESSION_REJECTED_EVENT, alRechazar);
      clearTimeout(temporizador);
    };
  }, [token, logout]);

  /**
   * Elimina la cuenta del usuario en el backend (hard delete)
   * y limpia toda la sesión local.
   */
  const deleteAccount = async () => {
    const res = await apiFetch(`${API_BASE}/api/user/account`, {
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
