// @vitest-environment jsdom
// Simula un bloqueador de contenido (por ejemplo Brave Shields): el script de Google no carga.
// Usa la librería real de OAuth; solo se dispara a mano el resultado de su etiqueta <script>.
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const GSI = 'script[src^="https://accounts.google.com/gsi/client"]';
const TITULO = 'Respuestas sobre la PUCV, con la fuente a la vista';
const AVISO = /No pudimos cargar el inicio de sesión de Google/;

async function abrirApp() {
  const { default: App } = await import('./App');
  render(<App />);
  await screen.findByRole('heading', { level: 1, name: TITULO });
}

/** Lo que hace el navegador con la etiqueta que inserta la librería. */
async function resolverScript(evento) {
  const etiquetas = document.querySelectorAll(GSI);
  expect(etiquetas.length).toBeGreaterThan(0);
  await act(async () => {
    etiquetas.forEach((s) => s.dispatchEvent(new Event(evento)));
  });
}

function abrirLogin() {
  fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));
}

function aceptarYContinuar() {
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: /Continuar con Google/ }));
}

describe('inicio de sesión con el script de Google bloqueado', () => {
  beforeEach(() => {
    window.history.pushState({}, '', '/');
    localStorage.clear();
    vi.stubGlobal('fetch', vi.fn(() => Promise.reject(new Error('no se esperaba ninguna llamada'))));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    delete window.google;
  });

  test('la página carga y el login avisa en vez de quedarse conectando', async () => {
    await abrirApp();
    await resolverScript('error');

    expect(screen.getByRole('heading', { level: 1, name: TITULO })).toBeTruthy();
    abrirLogin();
    expect(screen.getByRole('alert').textContent).toMatch(AVISO);

    aceptarYContinuar();
    expect(screen.queryByText('Conectando...')).toBeNull();
    expect(screen.getByRole('alert').textContent).toMatch(AVISO);
    expect(fetch).not.toHaveBeenCalled();
  });

  test('avisa si el bloqueador entrega un script vacío en lugar del de Google', async () => {
    await abrirApp();
    await resolverScript('load');

    abrirLogin();
    expect(screen.getByRole('alert').textContent).toMatch(AVISO);
  });

  test('un reemplazo incompleto de Google no deja la página en blanco', async () => {
    window.google = { accounts: { id: {} } };
    await abrirApp();
    await resolverScript('load');

    expect(screen.getByRole('heading', { level: 1, name: TITULO })).toBeTruthy();
    abrirLogin();
    expect(screen.getByRole('alert').textContent).toMatch(AVISO);
  });

  test('si el script nunca responde, tras la espera deja de conectar y avisa', async () => {
    await abrirAppConRelojFalso();
    abrirLogin();
    aceptarYContinuar();
    expect(screen.getByText('Conectando...')).toBeTruthy();

    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });

    expect(screen.queryByText('Conectando...')).toBeNull();
    expect(screen.getByRole('alert').textContent).toMatch(AVISO);
  });

  test('un clic antes de que Google cargue no deja el botón conectando para siempre', async () => {
    await abrirApp();
    abrirLogin();
    aceptarYContinuar();

    window.google = googleSimulado().google;
    await resolverScript('load');

    expect(screen.queryByText('Conectando...')).toBeNull();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('con el script cargado, el botón abre Google y no muestra aviso', async () => {
    const { google, pedirToken } = googleSimulado();
    await abrirApp();
    window.google = google;
    await resolverScript('load');

    abrirLogin();
    expect(screen.queryByRole('alert')).toBeNull();
    aceptarYContinuar();
    await waitFor(() => expect(pedirToken).toHaveBeenCalledTimes(1));
  });
});

async function abrirAppConRelojFalso() {
  const { default: App } = await import('./App');
  vi.useFakeTimers();
  render(<App />);
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
}

function googleSimulado() {
  const pedirToken = vi.fn();
  const google = { accounts: { oauth2: { initTokenClient: vi.fn(() => ({ requestAccessToken: pedirToken })) } } };
  return { google, pedirToken };
}
