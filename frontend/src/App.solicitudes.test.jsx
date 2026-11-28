/** Rutas públicas de privacidad, formulario de solicitud y accesos a ambos. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { crearToken } from './test/crearToken';

let respuesta;

function abrir(ruta) {
  window.history.pushState({}, '', ruta);
  return render(<App />);
}

function iniciarSesion(extra = {}) {
  localStorage.setItem('marc-ia-token', crearToken({ exp: Date.now() / 1000 + 3600 }));
  localStorage.setItem('marc-ia-user', JSON.stringify({
    email: 'alumno@mail.pucv.cl', name: 'Alumno', picture: '/favicon.svg', role: 'ESTUDIANTE', ...extra,
  }));
}

const envios = () => fetch.mock.calls.filter(([url]) => url.includes('/api/privacy-requests'));
const enlaces = (nombre) => screen.queryAllByRole('link', { name: nombre }).map((a) => a.getAttribute('href'));
const boton = () => screen.getByRole('button', { name: /Enviar solicitud|Enviando/ });
const escribir = (etiqueta, value) => fireEvent.change(screen.getByLabelText(etiqueta), { target: { value } });

function completar({ correo = 'persona@correo.cl' } = {}) {
  if (correo) escribir('Tu correo', correo);
  escribir('Qué necesitas', 'cancelacion');
  escribir('Describe tu solicitud', '  Quiero que borren mis datos.  ');
}

beforeEach(() => {
  respuesta = () => new Response('{}');
  vi.stubGlobal('fetch', vi.fn(async () => respuesta()));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('rutas públicas', () => {
  it.each([
    ['/privacidad', 'Política de privacidad'],
    ['/privacidad/solicitud', 'Solicitud de privacidad'],
  ])('%s se abre sin iniciar sesión', (ruta, titulo) => {
    abrir(ruta);

    expect(screen.getByRole('heading', { level: 1, name: titulo })).toBeTruthy();
    expect(window.location.pathname).toBe(ruta);
  });

  it.each(['/privacidad', '/privacidad/solicitud'])('%s también se abre con sesión', (ruta) => {
    iniciarSesion();
    abrir(ruta);

    expect(window.location.pathname).toBe(ruta);
  });

  it('la política completa enlaza al formulario en la misma pestaña', () => {
    const { container } = abrir('/privacidad');

    expect(container.textContent).toContain('Derechos ARCOP');
    expect(container.textContent).toContain('DeepSeek');
    const enlace = screen.getByRole('link', { name: 'solicitud de privacidad' });
    expect(enlace.getAttribute('target')).toBeNull();

    fireEvent.click(enlace);
    expect(window.location.pathname).toBe('/privacidad/solicitud');
  });
});

describe('accesos', () => {
  it.each(['/', '/cotizacion'])('el pie de %s enlaza a la política y al formulario', (ruta) => {
    abrir(ruta);

    expect(enlaces('Privacidad')).toContain('/privacidad');
    expect(enlaces('Solicitud de privacidad')).toContain('/privacidad/solicitud');
  });

  it('quien no acepta la política encuentra el formulario en el inicio de sesión', () => {
    abrir('/');
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar sesión' }));

    expect(screen.getByRole('checkbox').checked).toBe(false);
    expect(enlaces('Envía una solicitud de privacidad')).toEqual(['/privacidad/solicitud']);
  });

  it('el perfil enlaza a la política y al formulario', () => {
    iniciarSesion();
    abrir('/profile');

    expect(enlaces('Política de privacidad')).toEqual(['/privacidad']);
    expect(enlaces('Enviar una solicitud de privacidad')).toEqual(['/privacidad/solicitud']);
  });

  it('sugerencias avisa que lo aprobado se publica y ofrece la solicitud', () => {
    iniciarSesion();
    const { container } = abrir('/suggestions');

    expect(container.textContent).toContain('Las sugerencias aprobadas se publican');
    expect(enlaces('solicitud de privacidad')).toEqual(['/privacidad/solicitud']);
  });
});

describe('formulario de solicitud', () => {
  it('se envía sin cuenta y sin credenciales', async () => {
    abrir('/privacidad/solicitud');
    completar();

    fireEvent.click(boton());

    await screen.findByRole('heading', { name: 'Solicitud recibida' });
    expect(screen.getByRole('status').textContent).toContain('persona@correo.cl');
    const [[, opciones]] = envios();
    expect(opciones.method).toBe('POST');
    expect(opciones.headers.Authorization).toBeUndefined();
    expect(JSON.parse(opciones.body)).toEqual({
      contact_email: 'persona@correo.cl',
      request_type: 'cancelacion',
      description: 'Quiero que borren mis datos.',
      website: '',
    });
  });

  it('con sesión usa el correo de la cuenta y envía el token', async () => {
    iniciarSesion();
    abrir('/privacidad/solicitud');
    expect(screen.getByLabelText('Tu correo').readOnly).toBe(true);
    expect(screen.getByLabelText('Tu correo').value).toBe('alumno@mail.pucv.cl');
    completar({ correo: null });

    fireEvent.click(boton());

    await screen.findByRole('heading', { name: 'Solicitud recibida' });
    const [[, opciones]] = envios();
    expect(opciones.headers.Authorization).toMatch(/^Bearer /);
    expect(JSON.parse(opciones.body).contact_email).toBe('alumno@mail.pucv.cl');
  });

  it('admite hasta 5000 caracteres y exige un mínimo', () => {
    abrir('/privacidad/solicitud');
    expect(screen.getByLabelText('Describe tu solicitud').maxLength).toBe(5000);
    completar();
    expect(boton().disabled).toBe(false);

    escribir('Describe tu solicitud', 'corta     ');

    expect(boton().disabled).toBe(true);
  });

  it('esconde el campo trampa del teclado y de los lectores de pantalla', () => {
    abrir('/privacidad/solicitud');
    const trampa = screen.getByLabelText('No completes este campo');

    expect(trampa.tabIndex).toBe(-1);
    expect(trampa.closest('[aria-hidden="true"]')).toBeTruthy();
  });

  it.each([
    [429, /límite de solicitudes/],
    [422, /Revisa el correo/],
    [503, /No pudimos enviar/],
  ])('explica el error %i y conserva lo escrito', async (status, mensaje) => {
    respuesta = () => new Response('{}', { status });
    abrir('/privacidad/solicitud');
    completar();

    fireEvent.click(boton());

    expect((await screen.findByRole('alert')).textContent).toMatch(mensaje);
    expect(screen.getByLabelText('Describe tu solicitud').value).toContain('borren mis datos');
    await waitFor(() => expect(boton().disabled).toBe(false));
  });

  it('avisa cuando no hay conexión', async () => {
    respuesta = () => { throw new TypeError('Failed to fetch'); };
    abrir('/privacidad/solicitud');
    completar();

    fireEvent.click(boton());

    expect((await screen.findByRole('alert')).textContent).toMatch(/No pudimos enviar/);
  });
});
