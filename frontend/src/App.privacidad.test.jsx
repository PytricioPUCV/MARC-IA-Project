/** La política y el perfil describen lo que la aplicación realmente hace. */
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { crearToken } from './test/crearToken';

function abrir(ruta) {
  window.history.pushState({}, '', ruta);
  return render(<App />);
}

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('política de privacidad', () => {
  function abrirPolitica() {
    const { container } = abrir('/');
    fireEvent.click(screen.getByRole('button', { name: /Comenzar ahora/ }));
    fireEvent.click(screen.getByRole('button', { name: /Política de Privacidad/ }));
    return container.textContent;
  }

  it('informa que las consultas se envían a un proveedor externo de IA', () => {
    const texto = abrirPolitica();

    expect(texto).toContain('Procesamiento con un proveedor externo de IA');
    expect(texto).toContain('DeepSeek');
    expect(texto).toContain('proveedor externo con sede en China');
    expect(texto).toContain('preferencia de movilidad reducida, una instrucción');
    expect(texto).not.toContain('terceros ajenos');
  });

  it('no promete analíticas anónimas', () => {
    const texto = abrirPolitica();

    expect(texto).not.toMatch(/anonimizad/i);
    expect(texto).toContain('No son anónimas');
  });

  it('ofrece Sugerencias y reportes como canal, sin publicar correos', () => {
    const texto = abrirPolitica();
    const enlace = screen.getByRole('link', { name: 'Sugerencias y reportes' });

    expect(enlace.getAttribute('href')).toBe('/suggestions');
    // En otra pestaña, para no perder el formulario de inicio de sesión.
    expect(enlace.getAttribute('target')).toBe('_blank');
    expect(texto).toContain('disponible al iniciar sesión');
    expect(texto).not.toMatch(/soporte/i);
    expect(texto).not.toMatch(/[\w.+-]+@[\w-]+\.\w+/);
  });

  it('explica qué se borra y qué se conserva', () => {
    const texto = abrirPolitica();

    expect(texto).toContain('tus calificaciones y tus sugerencias');
    expect(texto).toContain('sin tu nombre ni tu correo');
  });
});

describe('perfil', () => {
  it('avisa que los administradores ven la actividad asociada al correo', () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')));
    localStorage.setItem('marc-ia-token', crearToken({ exp: Date.now() / 1000 + 3600 }));
    localStorage.setItem('marc-ia-user', JSON.stringify({
      email: 'alumno@mail.pucv.cl', name: 'Alumno', picture: '/favicon.svg', role: 'ESTUDIANTE',
    }));

    const { container } = abrir('/profile');

    expect(container.textContent).toContain(
      'Los administradores de MARC-IA pueden ver tus consultas, calificaciones y sugerencias junto a tu correo.',
    );
  });
});
