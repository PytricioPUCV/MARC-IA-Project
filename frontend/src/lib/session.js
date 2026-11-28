/** Utilidades de la sesión: claves guardadas, expiración del JWT y respuestas 401. */

export const TOKEN_KEY = 'marc-ia-token';
export const USER_KEY = 'marc-ia-user';
export const ACCESSIBILITY_KEY = 'marc-ia-accessibility';
export const SESSION_REJECTED_EVENT = 'marc-ia:session-rejected';

/**
 * Momento en que vence el JWT, en milisegundos.
 * Retorna null si no declara `exp` y 0 (ya vencido) si no se puede leer.
 * No verifica la firma: eso lo hace el backend.
 */
export function tokenExpiresAt(token) {
  try {
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const { exp } = JSON.parse(atob(padded));
    return typeof exp === 'number' ? exp * 1000 : null;
  } catch {
    return 0;
  }
}

export function isTokenExpired(token, now = Date.now()) {
  const expiresAt = tokenExpiresAt(token);
  return expiresAt !== null && expiresAt <= now;
}

/**
 * Igual que fetch, para las llamadas autenticadas: si el backend responde 401
 * a una petición con token, avisa a AuthProvider para que cierre la sesión.
 */
export async function apiFetch(url, options) {
  const response = await fetch(url, options);
  const authorization = options?.headers?.Authorization;
  if (response.status === 401 && authorization?.startsWith('Bearer ')) {
    const token = authorization.slice('Bearer '.length);
    window.dispatchEvent(new CustomEvent(SESSION_REJECTED_EVENT, { detail: token }));
  }
  return response;
}
