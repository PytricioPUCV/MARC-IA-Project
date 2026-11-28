import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import ThemeToggle from './ThemeToggle';

beforeEach(() => {
  document.documentElement.dataset.theme = 'light';
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe('ThemeToggle', () => {
  it('cambia el tema, lo guarda y actualiza su etiqueta', () => {
    render(<ThemeToggle />);

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar a tema oscuro' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(localStorage.getItem('marc-ia-theme')).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar a tema claro' }));

    expect(document.documentElement.dataset.theme).toBe('light');
    expect(localStorage.getItem('marc-ia-theme')).toBe('light');
  });

  it('mantiene sincronizados varios botones', () => {
    render(<><ThemeToggle /><ThemeToggle /></>);

    fireEvent.click(screen.getAllByRole('button')[0]);

    expect(screen.getAllByRole('button', { name: 'Cambiar a tema claro' })).toHaveLength(2);
  });
});
