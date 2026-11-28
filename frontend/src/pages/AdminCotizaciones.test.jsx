/** Detalle de una cotización en el panel de administración. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AdminCotizaciones from './AdminCotizaciones';

// Mismos campos que entrega GET /api/admin/cotizaciones.
const cotizacion = {
  id: 'c1',
  plan_name: 'alto',
  payment_status: 'pagada',
  request_status: 'pagada',
  flow_token: 'token-flow',
  flow_order: '987654',
  contact_name: 'Ana Pérez',
  contact_email: 'ana@institucion.cl',
  contact_institution: null,
  contact_phone: null,
  amount: 1000,
  created_at: '2026-11-01T10:00:00',
  contacted_at: null,
  contacted_by: null,
};

async function abrirDetalle(cambios = {}) {
  const cuerpo = { total: 1, items: [{ ...cotizacion, ...cambios }] };
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(cuerpo))));
  const { container } = render(<AdminCotizaciones token="t" />);
  fireEvent.click(await screen.findByText('Ana Pérez'));
  return container;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('detalle de cotización', () => {
  it('muestra el número de orden de Flow', async () => {
    const pantalla = await abrirDetalle();

    expect(screen.getByText('Orden de Flow')).toBeTruthy();
    expect(screen.getByText('987654')).toBeTruthy();
    expect(pantalla.textContent).not.toContain('undefined');
  });

  it('muestra un guion mientras Flow no asigna una orden', async () => {
    const pantalla = await abrirDetalle({ flow_order: null, contact_phone: '+56 9 1' });

    const etiqueta = screen.getByText('Orden de Flow');
    expect(etiqueta.parentElement.textContent).toBe('Orden de Flow—');
    expect(pantalla.textContent).not.toContain('undefined');
  });
});
