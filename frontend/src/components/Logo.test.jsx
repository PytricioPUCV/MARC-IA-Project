import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import Logo from './Logo';

afterEach(cleanup);

const formas = () => screen.getAllByRole('img', { name: 'MARC-IA' });

describe('Logo', () => {
  it('muestra la placa completa por defecto', () => {
    render(<Logo />);

    const [placa] = formas();
    const [, , ancho, alto] = placa.getAttribute('viewBox').split(' ').map(Number);
    expect(ancho).toBeGreaterThan(alto * 2);
  });

  it('muestra una placa cuadrada en la versión compacta', () => {
    render(<Logo compact />);

    expect(formas()[0].getAttribute('viewBox')).toBe('0 0 64 64');
  });

  it('en modo responsivo alterna las dos según el ancho de pantalla', () => {
    render(<Logo responsive />);

    const [compacta, completa] = formas();
    expect(compacta.getAttribute('class')).toContain('sm:hidden');
    expect(completa.getAttribute('class')).toContain('hidden');
    expect(completa.getAttribute('class')).toContain('sm:block');
  });

  it('usa los colores del tema y no necesita ninguna fuente', () => {
    const { container } = render(<><Logo /><Logo compact /></>);

    expect(container.querySelector('text')).toBeNull();
    for (const parte of container.querySelectorAll('g > *')) {
      expect(parte.getAttribute('fill')).toMatch(/^var\(--c-/);
    }
    const ids = [...container.querySelectorAll('clipPath')].map((c) => c.id);
    expect(new Set(ids).size).toBe(2);
  });
});
