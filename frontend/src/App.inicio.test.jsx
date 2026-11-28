/** Portada y cotización rediseñadas: contenido, navegación y sesión. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { readableSource } from './lib/sources';
import { crearToken } from './test/crearToken';

let desplazado;

function abrir(ruta) {
  window.history.pushState({}, '', ruta);
  return render(<App />);
}

function iniciarSesion() {
  localStorage.setItem('marc-ia-token', crearToken({ exp: Date.now() / 1000 + 3600 }));
  localStorage.setItem('marc-ia-user', JSON.stringify({
    email: 'alumno@mail.pucv.cl', name: 'Alumno', picture: '/favicon.svg', role: 'ESTUDIANTE',
  }));
}

const cabecera = () => within(screen.getByRole('banner'));

beforeEach(() => {
  desplazado = [];
  Element.prototype.scrollIntoView = function scrollIntoView() { desplazado.push(this.id); };
  vi.stubGlobal('fetch', vi.fn(async () => new Response('[]')));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('portada', () => {
  it('presenta el titular nuevo y los temas de la base de conocimiento', () => {
    abrir('/');

    expect(screen.getByRole('heading', { level: 1 }).textContent)
      .toBe('Respuestas sobre la PUCV, con la fuente a la vista');
    expect(screen.getAllByRole('heading', { level: 3 }).slice(0, 5).map((h) => h.textContent)).toEqual([
      'Salas y accesos', 'Vida académica', 'Becas y servicios', 'Trámites y aranceles', 'Urgencias',
    ]);
  });

  it('muestra la sección de movilidad reducida y la foto de la ENE', () => {
    abrir('/');

    expect(screen.getByRole('heading', { name: 'Rutas pensadas para movilidad reducida' })).toBeTruthy();
    expect(screen.getByRole('img', { name: /Escuela de Negocios y Economía/ })).toBeTruthy();
  });

  it('cita en el ejemplo la fuente con el mismo nombre que usa el chat', () => {
    const { container } = abrir('/');
    const real = readableSource(
      '01_Infraestructura_y_Mapas > Campus y Sedes > 02_TEXTO_Edificio_IBC_-_Estudiantes_PUCV',
    );

    expect(container.querySelector('.demo .sources-list li').textContent)
      .toBe(`1${real.name}${real.category}`);
  });

  it.each(['temas', 'como'])('la cabecera enlaza a la sección #%s', (id) => {
    const { container } = abrir('/');

    expect(cabecera().getAllByRole('link').map((a) => a.getAttribute('href'))).toContain(`#${id}`);
    expect(container.querySelector(`section#${id}`)).toBeTruthy();
  });

  it('sin sesión ofrece entrar desde la cabecera, la portada y el cierre', () => {
    abrir('/');

    expect(screen.getAllByRole('button', { name: 'Entrar con mi correo PUCV' })).toHaveLength(2);
    fireEvent.click(cabecera().getByRole('button', { name: 'Iniciar sesión' }));

    expect(screen.getByRole('dialog', { name: 'Bienvenido a MARC-IA' })).toBeTruthy();
  });

  it('con sesión ofrece ir al chat y permite salir desde el menú', async () => {
    iniciarSesion();
    abrir('/info');
    expect(screen.queryByRole('button', { name: /Iniciar sesión|Entrar con mi correo/ })).toBeNull();
    expect(cabecera().getByRole('link', { name: 'Ir al chat' }).getAttribute('href')).toBe('/chat');
    expect(screen.queryByRole('button', { name: 'Salir' })).toBeNull();

    fireEvent.click(cabecera().getByRole('button', { name: 'Menú de Alumno' }));
    fireEvent.click(screen.getByRole('button', { name: 'Salir' }));

    await waitFor(() => expect(localStorage.getItem('marc-ia-token')).toBeNull());
    expect(window.location.pathname).toBe('/');
  });
});

describe('cotización', () => {
  it('permite volver a los temas de la portada', async () => {
    abrir('/cotizacion');

    fireEvent.click(screen.getByRole('link', { name: 'Temas' }));

    expect(window.location.pathname).toBe('/info');
    await waitFor(() => expect(desplazado).toContain('temas'));
  });

  it('comparte la cabecera, con el logo y el regreso al inicio', () => {
    abrir('/cotizacion');

    expect(cabecera().getByRole('link', { name: 'Volver al inicio' }).getAttribute('href')).toBe('/');
    expect(cabecera().getAllByRole('img', { name: 'MARC-IA' }).length).toBeGreaterThan(0);
  });
});
