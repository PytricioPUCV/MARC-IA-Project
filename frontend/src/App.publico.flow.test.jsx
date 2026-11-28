/** Inicio de sesión y cotización contra una API simulada: lo que se pide al backend. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { crearToken } from './test/crearToken';

// Google responde de inmediato con un token de prueba.
vi.mock('@react-oauth/google', () => ({
  GoogleOAuthProvider: ({ children }) => children,
  useGoogleLogin: ({ onSuccess }) => () => onSuccess({ access_token: 'token-google' }),
}));

let respuestas;

function abrir(ruta) {
  window.history.pushState({}, '', ruta);
  return render(<App />);
}

const pedidos = (ruta) => fetch.mock.calls.filter(([url]) => new URL(url).pathname === ruta);
const abrirInicioDeSesion = () => fireEvent.click(
  screen.getAllByRole('button', { name: /^(Comenzar ahora|Entrar con mi correo PUCV)$/ })[0],
);

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {};
  respuestas = {};
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    const [cuerpo, status = 200] = respuestas[new URL(url).pathname] ?? [[]];
    return new Response(JSON.stringify(cuerpo), { status });
  }));
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('inicio de sesión', () => {
  it('exige aceptar la política antes de continuar con Google', () => {
    abrir('/');
    abrirInicioDeSesion();
    const google = screen.getByRole('button', { name: /Continuar con Google/ });
    expect(google.disabled).toBe(true);

    fireEvent.click(screen.getByRole('checkbox'));

    expect(google.disabled).toBe(false);
  });

  it('envía el token de Google, guarda la sesión y abre el chat', async () => {
    respuestas['/api/auth/google'] = [{
      token: crearToken({ exp: Date.now() / 1000 + 3600 }),
      user: { email: 'alumno@mail.pucv.cl', name: 'Alumno', picture: '/favicon.svg', role: 'ESTUDIANTE' },
    }];
    abrir('/');
    abrirInicioDeSesion();
    fireEvent.click(screen.getByRole('checkbox'));

    fireEvent.click(screen.getByRole('button', { name: /Continuar con Google/ }));

    await waitFor(() => expect(window.location.pathname).toBe('/chat'));
    expect(JSON.parse(pedidos('/api/auth/google')[0][1].body)).toEqual({ access_token: 'token-google' });
    expect(localStorage.getItem('marc-ia-token')).toBeTruthy();
  });

  it('muestra el motivo cuando el backend rechaza la cuenta', async () => {
    respuestas['/api/auth/google'] = [{ detail: 'Solo cuentas institucionales' }, 403];
    abrir('/');
    abrirInicioDeSesion();
    fireEvent.click(screen.getByRole('checkbox'));

    fireEvent.click(screen.getByRole('button', { name: /Continuar con Google/ }));

    await screen.findByText('Solo cuentas institucionales');
    expect(window.location.pathname).toBe('/');
  });
});

describe('cotización', () => {
  function enviarFormulario() {
    abrir('/cotizacion');
    fireEvent.click(screen.getAllByRole('button', { name: /Solicitar cotización/ })[1]);
    fireEvent.change(screen.getByLabelText(/Nombre completo/), { target: { value: 'Ana Pérez' } });
    fireEvent.change(screen.getByLabelText(/Correo electrónico/), { target: { value: 'ana@institucion.cl' } });
    fireEvent.click(screen.getByRole('button', { name: /Continuar al pago/ }));
  }

  it('envía el plan elegido y los datos de contacto', async () => {
    respuestas['/api/cotizacion'] = [{}];
    enviarFormulario();

    await screen.findByText('No se recibió la URL de pago');
    expect(JSON.parse(pedidos('/api/cotizacion')[0][1].body)).toEqual({
      plan_name: 'mediano',
      contact_name: 'Ana Pérez',
      contact_email: 'ana@institucion.cl',
      contact_institution: '',
      contact_phone: '',
    });
  });

  it('explica un error de validación', async () => {
    respuestas['/api/cotizacion'] = [{ detail: [{ msg: 'x' }] }, 422];
    enviarFormulario();

    await screen.findByText(/Revisa los datos del formulario/);
  });

  it('consulta el estado del pago al volver de Flow', async () => {
    respuestas['/api/cotizacion/status'] = [{ status: 'approved', plan_name: 'alto' }];
    abrir('/cotizacion/resultado?token=t1');

    await screen.findByRole('heading', { name: '¡Solicitud registrada exitosamente!' });
    expect(screen.getByText('Plan Alto')).toBeTruthy();
    expect(pedidos('/api/cotizacion/status')[0][0]).toMatch(/\?token=t1$/);
  });
});
