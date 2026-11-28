/** Sesión vencida: la app completa, con la API simulada. */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { SESSION_REJECTED_EVENT } from './lib/session';
import { crearToken } from './test/crearToken';

const ahora = () => Math.floor(Date.now() / 1000);
const tokenVigente = () => crearToken({ exp: ahora() + 3600 });

function guardarSesion(token, role = 'ESTUDIANTE') {
  localStorage.setItem('marc-ia-token', token);
  localStorage.setItem('marc-ia-user', JSON.stringify({
    email: 'alumno@mail.pucv.cl', name: 'Alumno', picture: '/favicon.svg', role,
  }));
}

function simularApi(status) {
  const api = vi.fn(async () => new Response('[]', { status }));
  vi.stubGlobal('fetch', api);
  return api;
}

function abrir(ruta) {
  window.history.pushState({}, '', ruta);
  render(<App />);
}

async function esperarCierreDeSesion() {
  await waitFor(() => expect(window.location.pathname).toBe('/'));
  expect(localStorage.getItem('marc-ia-token')).toBeNull();
  expect(localStorage.getItem('marc-ia-user')).toBeNull();
  // La URL cambia antes de que la portada se pinte: hay que esperar el botón.
  expect((await screen.findAllByRole('button', { name: 'Iniciar sesión' })).length).toBeGreaterThan(0);
}

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('sesión vencida', () => {
  it('descarta al cargar un token expirado, sin llamar a la API', async () => {
    const api = simularApi(200);
    guardarSesion(crearToken({ exp: ahora() - 60 }));

    abrir('/chat');

    await esperarCierreDeSesion();
    expect(api).not.toHaveBeenCalled();
  });

  it('descarta un token ilegible', async () => {
    simularApi(200);
    guardarSesion('token-corrupto');

    abrir('/profile');

    await esperarCierreDeSesion();
  });

  it.each([
    ['/chat', 'ESTUDIANTE'],
    ['/admin', 'ADMIN'],
  ])('cierra la sesión si el backend responde 401 en %s', async (ruta, role) => {
    const api = simularApi(401);
    guardarSesion(tokenVigente(), role);

    abrir(ruta);

    await esperarCierreDeSesion();
    expect(api).toHaveBeenCalled();
  });

  it('cierra la sesión cuando el token vence con la app abierta', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    simularApi(200);
    guardarSesion(crearToken({ exp: ahora() + 120 }));
    abrir('/chat');
    expect(window.location.pathname).toBe('/chat');

    await act(() => vi.advanceTimersByTimeAsync(121_000));

    await esperarCierreDeSesion();
  });
});

describe('sesión vigente', () => {
  it.each([200, 403, 500])('se mantiene si la API responde %i', async (status) => {
    const api = simularApi(status);
    const token = tokenVigente();
    guardarSesion(token);

    abrir('/chat');
    await waitFor(() => expect(api).toHaveBeenCalled());
    await act(async () => {});

    expect(window.location.pathname).toBe('/chat');
    expect(localStorage.getItem('marc-ia-token')).toBe(token);
  });

  it('ignora el 401 atrasado de un token anterior', async () => {
    simularApi(200);
    const token = tokenVigente();
    guardarSesion(token);
    abrir('/chat');

    await act(async () => {
      window.dispatchEvent(
        new CustomEvent(SESSION_REJECTED_EVENT, { detail: 'token-anterior' }),
      );
    });

    expect(window.location.pathname).toBe('/chat');
    expect(localStorage.getItem('marc-ia-token')).toBe(token);
  });
});
