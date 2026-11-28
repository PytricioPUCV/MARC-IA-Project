/** La página de cotización solo promete lo que la aplicación hace. */
import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it } from 'vitest';
import CotizacionPage from './CotizacionPage';

const mostrar = () => render(<MemoryRouter><CotizacionPage /></MemoryRouter>);

afterEach(cleanup);

describe('página de cotización', () => {
  it('ofrece los tres planes que acepta la API', () => {
    mostrar();

    for (const nombre of ['Plan Pequeño', 'Plan Mediano', 'Plan Alto']) {
      expect(screen.getByRole('heading', { name: nombre })).toBeTruthy();
    }
    expect(screen.getAllByRole('button', { name: /Solicitar cotización/ })).toHaveLength(3);
  });

  it('no anuncia funciones que no existen en el código', () => {
    const { container } = mostrar();

    expect(container.textContent).not.toMatch(
      /API de integración|24\/7|Soporte|Personalización|tiempo real|Hasta \d+|Más popular/,
    );
  });
});
