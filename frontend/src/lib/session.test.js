import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  SESSION_REJECTED_EVENT, apiFetch, isTokenExpired, tokenExpiresAt,
} from './session';
import { crearToken } from '../test/crearToken';

describe('expiración del token', () => {
  it('lee la fecha de expiración en milisegundos', () => {
    expect(tokenExpiresAt(crearToken({ exp: 2000 }))).toBe(2_000_000);
  });

  it('distingue un token vigente de uno vencido', () => {
    const token = crearToken({ exp: 2000 });
    expect(isTokenExpired(token, 1_999_999)).toBe(false);
    expect(isTokenExpired(token, 2_000_000)).toBe(true);
  });

  it('acepta un payload con caracteres no ASCII', () => {
    const token = crearToken({ exp: 2000, name: 'José Peña ♿' });
    expect(tokenExpiresAt(token)).toBe(2_000_000);
  });

  it('deja al backend decidir si el token no declara exp', () => {
    expect(isTokenExpired(crearToken({}))).toBe(false);
  });

  it.each(['', 'no-es-un-jwt', 'a.%%%.c'])('trata como vencido un token ilegible: "%s"', (token) => {
    expect(isTokenExpired(token)).toBe(true);
  });
});

describe('apiFetch', () => {
  const escucha = vi.fn();
  window.addEventListener(SESSION_REJECTED_EVENT, escucha);

  afterEach(() => {
    escucha.mockClear();
    vi.unstubAllGlobals();
  });

  const responder = (status) =>
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status })));

  const conToken = { headers: { Authorization: 'Bearer abc' } };

  it('avisa cuando el backend responde 401 a una petición autenticada', async () => {
    responder(401);
    const respuesta = await apiFetch('/api/x', conToken);
    expect(respuesta.status).toBe(401);
    expect(escucha).toHaveBeenCalledTimes(1);
    expect(escucha.mock.calls[0][0].detail).toBe('abc');
  });

  it.each([200, 403, 404, 500])('no avisa con un %i', async (status) => {
    responder(status);
    await apiFetch('/api/x', conToken);
    expect(escucha).not.toHaveBeenCalled();
  });

  it('no avisa si la petición no llevaba token', async () => {
    responder(401);
    await apiFetch('/api/auth/google', { method: 'POST' });
    expect(escucha).not.toHaveBeenCalled();
  });
});

describe('llamadas autenticadas', () => {
  const fuentes = import.meta.glob(['../**/*.{js,jsx}', '!../**/*.test.*'], {
    query: '?raw',
    import: 'default',
    eager: true,
  });

  it('ningún archivo que envía Authorization usa fetch directamente', () => {
    const infractores = Object.entries(fuentes)
      .filter(([ruta]) => !ruta.endsWith('/session.js'))
      .filter(([, codigo]) => codigo.includes('Authorization') && /\bfetch\(/.test(codigo))
      .map(([ruta]) => ruta);

    expect(Object.keys(fuentes).length).toBeGreaterThan(10);
    expect(infractores).toEqual([]);
  });
});
