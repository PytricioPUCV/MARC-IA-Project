/** Presentación del chat: menú de usuario, fuentes, edificios y accesibilidad. */
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { crearToken } from './test/crearToken';

const respuesta = {
  respuesta: 'La sala está en el piso 2.',
  session_id: 's1',
  documentos: [
    { titulo: '01_Infraestructura_y_Mapas > Campus y Sedes > 02_TEXTO_Edificio_IBC_-_Estudiantes_PUCV', documento: 'a' },
    { titulo: '01_Infraestructura_y_Mapas > Campus y Sedes > 02_TEXTO_Edificio_IBC_-_Estudiantes_PUCV', documento: 'b' },
    { titulo: '99_Reportes_Validados > reporte_validado_45740439-17a5-489e-a32a-81e59c7fb1d0', documento: 'c' },
  ],
  building_image: {
    building: 'IBC',
    image_url: '/assets/building-images/ibc.jpg',
    image_alt: 'Fachada de la sede Isabel Brown Caces',
  },
};

function abrirChat(extra = {}) {
  vi.stubGlobal('fetch', vi.fn(async (url) => new Response(JSON.stringify(
    new URL(url).pathname === '/api/chat' ? respuesta : [],
  ))));
  localStorage.setItem('marc-ia-token', crearToken({ exp: Date.now() / 1000 + 3600 }));
  localStorage.setItem('marc-ia-user', JSON.stringify({
    email: 'alumno@mail.pucv.cl', name: 'Alumno', picture: '/favicon.svg', role: 'ESTUDIANTE', ...extra,
  }));
  window.history.pushState({}, '', '/chat');
  return render(<App />);
}

async function preguntar(texto) {
  const campo = screen.getByRole('textbox', { name: 'Tu consulta' });
  await waitFor(() => expect(campo.disabled).toBe(false));
  fireEvent.change(campo, { target: { value: texto } });
  fireEvent.click(screen.getByRole('button', { name: 'Enviar mensaje' }));
  await waitFor(() => expect(campo.disabled).toBe(false));
}

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {};
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('menú de usuario', () => {
  const abrirMenu = () => fireEvent.click(screen.getByRole('button', { name: 'Menú de Alumno' }));

  it('guarda Inicio y Salir dentro del menú', () => {
    abrirChat();
    expect(screen.queryByRole('button', { name: 'Salir' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Inicio' })).toBeNull();

    abrirMenu();

    expect(screen.getByRole('link', { name: 'Mi perfil' }).getAttribute('href')).toBe('/profile');
    expect(screen.getByRole('link', { name: 'Inicio' }).getAttribute('href')).toBe('/info');
    expect(screen.getByRole('button', { name: 'Salir' })).toBeTruthy();
  });

  it('se cierra con Escape y devuelve el foco al botón', () => {
    abrirChat();
    abrirMenu();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('button', { name: 'Salir' })).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Menú de Alumno' }));
  });

  it('se cierra al pulsar fuera', () => {
    abrirChat();
    abrirMenu();

    fireEvent.pointerDown(document.body);

    expect(screen.queryByRole('button', { name: 'Salir' })).toBeNull();
  });

  it('cierra la sesión y vuelve al inicio', async () => {
    abrirChat();
    abrirMenu();

    fireEvent.click(screen.getByRole('button', { name: 'Salir' }));

    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(localStorage.getItem('marc-ia-token')).toBeNull();
  });
});

describe('conversación', () => {
  it('ofrece las preguntas sugeridas cuando está vacía', async () => {
    abrirChat();

    expect(screen.getByRole('heading', { name: '¿Qué necesitas saber?' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /¿Dónde queda la biblioteca\?/ }));

    await screen.findByText('La sala está en el piso 2.');
  });

  it('muestra las fuentes plegadas, sin repetidas y con nombres legibles', async () => {
    const { container } = abrirChat();
    await preguntar('¿Cómo llego al IBC?');

    const boton = screen.getByRole('button', { name: 'Ver fuentes (2)' });
    expect(boton.getAttribute('aria-expanded')).toBe('false');
    expect(container.textContent).not.toContain('Edificio IBCCampus');

    fireEvent.click(boton);

    const [primera, segunda] = within(container.querySelector('.sources-list')).getAllByRole('listitem');
    expect(primera.textContent).toContain('Edificio IBC');
    expect(primera.textContent).toContain('Campus y Sedes');
    expect(segunda.textContent).toContain('Reporte validado');
    expect(container.textContent).not.toMatch(/_|45740439/);
  });

  it('muestra la placa del edificio una sola vez por conversación', async () => {
    const { container } = abrirChat();

    await preguntar('IBC');
    await preguntar('otra vez el IBC');

    const placas = container.querySelectorAll('.building-card');
    expect(placas).toHaveLength(1);
    expect(placas[0].querySelector('figcaption').textContent).toContain('IBC');
    expect(placas[0].querySelector('img').getAttribute('src')).toMatch(/\/assets\/building-images\/ibc\.jpg$/);
  });

  it.each([true, false])('aviso de movilidad reducida cuando la preferencia es %s', (activa) => {
    abrirChat({ reduced_mobility: activa });

    const aviso = screen.queryByText('Movilidad reducida activa: se priorizan rutas accesibles');
    expect(Boolean(aviso)).toBe(activa);
  });
});
