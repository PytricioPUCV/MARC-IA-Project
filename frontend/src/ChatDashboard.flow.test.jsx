/** Flujo del chat contra una API simulada: lo que se pide al backend. */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { crearToken } from './test/crearToken';

const edificio = {
  building: 'IBC',
  image_url: '/assets/building-images/ibc.jpg',
  image_alt: 'Fachada de la sede Isabel Brown Caces',
};
const documento = { titulo: 'Campus y Sedes > 02_TEXTO_Edificio_IBC', documento: 'x' };

let llamadas;

function simularApi() {
  llamadas = [];
  let sesiones = [{ id: 's1', title: 'Conversación previa' }];

  vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
    const ruta = new URL(url).pathname;
    const metodo = options.method ?? 'GET';
    const cuerpo = options.body ? JSON.parse(options.body) : undefined;
    llamadas.push({ metodo, ruta, cuerpo });

    const responder = (datos) => new Response(JSON.stringify(datos));
    if (ruta === '/api/sessions') return responder(sesiones);
    if (ruta === '/api/sessions/s1/messages') {
      return responder([
        { id: 'm1', role: 'usuario', content: 'Pregunta guardada' },
        { id: 'm2', role: 'bot', content: 'Respuesta guardada' },
      ]);
    }
    if (ruta === '/api/chat') {
      sesiones = [{ id: 's2', title: 'Sesión nueva' }, ...sesiones];
      return responder({
        respuesta: `Respuesta a ${cuerpo.consulta}`,
        session_id: cuerpo.session_id ?? 's2',
        documentos: [documento, documento],
        building_image: edificio,
      });
    }
    return responder({});
  }));
}

function abrirChat(extra = {}) {
  localStorage.setItem('marc-ia-token', crearToken({ exp: Date.now() / 1000 + 3600 }));
  localStorage.setItem('marc-ia-user', JSON.stringify({
    email: 'alumno@mail.pucv.cl', name: 'Alumno', picture: '/favicon.svg', role: 'ESTUDIANTE', ...extra,
  }));
  window.history.pushState({}, '', '/chat');
  return render(<App />);
}

async function preguntar(container, texto) {
  const campo = container.querySelector('input.chat-input');
  await waitFor(() => expect(campo.disabled).toBe(false));
  fireEvent.change(campo, { target: { value: texto } });
  fireEvent.submit(campo.closest('form'));
  await screen.findByText(`Respuesta a ${texto}`);
}

const pedidos = (metodo, ruta) => llamadas.filter((l) => l.metodo === metodo && l.ruta === ruta);

beforeEach(() => {
  Element.prototype.scrollIntoView = () => {};
  simularApi();
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('flujo del chat', () => {
  it('abre una conversación guardada', async () => {
    abrirChat();

    fireEvent.click(await screen.findByText('Conversación previa'));

    await screen.findByText('Respuesta guardada');
    expect(pedidos('GET', '/api/sessions/s1/messages')).toHaveLength(1);
  });

  it('envía la consulta, continúa la sesión y actualiza la lista', async () => {
    const { container } = abrirChat();

    await preguntar(container, 'uno');
    await preguntar(container, 'dos');

    expect(pedidos('POST', '/api/chat').map((l) => l.cuerpo)).toEqual([
      { consulta: 'uno', session_id: null },
      { consulta: 'dos', session_id: 's2' },
    ]);
    await screen.findByText('Sesión nueva');
    expect(pedidos('GET', '/api/sessions')).toHaveLength(2);
  });

  it('envía la calificación con la pregunta y la respuesta', async () => {
    const { container } = abrirChat();
    await preguntar(container, 'uno');

    fireEvent.click(screen.getByRole('button', { name: /^(Respuesta útil|Me sirvió)$/ }));
    fireEvent.click(screen.getByRole('button', { name: '5' }));
    fireEvent.change(screen.getByPlaceholderText(/Comentario opcional/), {
      target: { value: 'clara' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Enviar Feedback' }));

    await screen.findByText(/Gracias por tu feedback/);
    expect(pedidos('POST', '/api/feedback')[0].cuerpo).toEqual({
      question: 'uno',
      answer: 'Respuesta a uno',
      feedback_type: 'positive',
      rating: 5,
      comment: 'clara',
      session_id: 's2',
    });
  });

  it('elimina una conversación tras confirmar', async () => {
    vi.stubGlobal('confirm', vi.fn(() => true));
    abrirChat();
    await screen.findByText('Conversación previa');

    fireEvent.click(screen.getByRole('button', { name: /^Eliminar chat/ }));

    await waitFor(() => expect(screen.queryByText('Conversación previa')).toBeNull());
    expect(pedidos('DELETE', '/api/sessions/s1')).toHaveLength(1);
  });

  it('empieza una conversación nueva sin la sesión anterior', async () => {
    const { container } = abrirChat();
    await preguntar(container, 'uno');

    fireEvent.click(screen.getByRole('button', { name: /Nuevo chat/i }));
    expect(screen.queryByText('Respuesta a uno')).toBeNull();
    await preguntar(container, 'tres');

    expect(pedidos('POST', '/api/chat').at(-1).cuerpo.session_id).toBeNull();
  });
});
