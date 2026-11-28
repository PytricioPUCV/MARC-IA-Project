/** Las solicitudes de privacidad se gestionan aparte de las sugerencias. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { crearToken } from '../test/crearToken';
import AdminPrivacidad from './AdminPrivacidad';

// Mismos campos que entrega GET /api/admin/privacy-requests.
const solicitud = {
  id: 'p1',
  contact_email: 'persona@correo.cl',
  verified: false,
  request_type: 'cancelacion',
  description: 'Quiero que borren mis datos.',
  status: 'pendiente',
  created_at: '2026-11-20T10:00:00Z',
  resolved_at: null,
  resolved_by: null,
};

function simularApi() {
  let pendientes = [solicitud];
  vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
    const { pathname, searchParams } = new URL(url);
    if (options.method === 'PATCH') {
      pendientes = [];
      return new Response('{}');
    }
    if (pathname !== '/api/admin/privacy-requests') return new Response('[]');
    const items = searchParams.get('status') === 'pendiente'
      ? pendientes
      : [{ ...solicitud, id: 'p0', status: 'resuelta', resolved_at: '2026-11-21T10:00:00Z', resolved_by: 'jefa@mail.pucv.cl' }];
    return new Response(JSON.stringify({ total: items.length, items }));
  }));
}

const modificaciones = () => fetch.mock.calls.filter(([, o]) => o?.method === 'PATCH');

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('panel de privacidad', () => {
  it('muestra la solicitud completa y advierte que el correo no está verificado', async () => {
    simularApi();
    render(<AdminPrivacidad token="t" />);

    await screen.findByText('Quiero que borren mis datos.');
    expect(screen.getByRole('heading', { level: 3, name: 'Cancelación' })).toBeTruthy();
    expect(screen.getByRole('link', { name: solicitud.contact_email }).getAttribute('href'))
      .toBe('mailto:persona@correo.cl');
    expect(screen.getByText('Correo sin verificar')).toBeTruthy();
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe('Bearer t');
  });

  it('marca como resuelta solo tras confirmar', async () => {
    simularApi();
    const confirmar = vi.fn(() => false);
    vi.stubGlobal('confirm', confirmar);
    render(<AdminPrivacidad token="t" />);
    const resolver = await screen.findByRole('button', { name: 'Marcar como resuelta' });

    fireEvent.click(resolver);
    expect(modificaciones()).toHaveLength(0);

    confirmar.mockReturnValue(true);
    fireEvent.click(resolver);

    await screen.findByText('No hay solicitudes pendientes.');
    expect(modificaciones()[0][0]).toMatch(/\/api\/admin\/privacy-requests\/p1\/resolver$/);
  });

  it('permite revisar las resueltas', async () => {
    simularApi();
    render(<AdminPrivacidad token="t" />);

    fireEvent.click(screen.getByRole('button', { name: 'Resueltas' }));

    await screen.findByText(/por jefa@mail\.pucv\.cl/);
    expect(screen.queryByRole('button', { name: 'Marcar como resuelta' })).toBeNull();
  });

  it('avisa si no se pueden cargar', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
    render(<AdminPrivacidad token="t" />);

    expect((await screen.findByRole('alert')).textContent).toContain('No se pudieron cargar');
    expect(screen.queryByText('No hay solicitudes pendientes.')).toBeNull();
  });

  it('tiene su propia pestaña, separada de Sugerencias', async () => {
    simularApi();
    localStorage.setItem('marc-ia-token', crearToken({ exp: Date.now() / 1000 + 3600 }));
    localStorage.setItem('marc-ia-user', JSON.stringify({
      email: 'jefa@mail.pucv.cl', name: 'Jefa', picture: '/favicon.svg', role: 'ADMIN',
    }));
    window.history.pushState({}, '', '/admin');
    render(<App />);
    const pedidas = () => fetch.mock.calls.filter(([url]) => url.includes('privacy-requests'));

    fireEvent.click(screen.getByRole('button', { name: 'Sugerencias' }));
    await waitFor(() => expect(fetch.mock.calls.some(([url]) => url.includes('suggestions'))).toBe(true));
    expect(pedidas()).toHaveLength(0);
    expect(screen.queryByText(solicitud.description)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Privacidad' }));
    await screen.findByText(solicitud.description);
  });
});
