import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';

export default function MessageInput({ onEnviar, deshabilitado }) {
  const [mensaje, setMensaje] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    const texto = mensaje.trim();
    if (!texto || deshabilitado) return;
    onEnviar(texto);
    setMensaje('');
  };

  return (
    <div className="chat-input-area">
      <form onSubmit={handleSubmit} className="chat-input-form">
        <input
          ref={inputRef}
          type="text"
          value={mensaje}
          onChange={(e) => setMensaje(e.target.value)}
          aria-label="Tu consulta"
          placeholder="Escribe tu consulta aquí"
          className="chat-input"
          autoComplete="off"
          disabled={deshabilitado}
        />
        <button
          type="submit"
          disabled={!mensaje.trim() || deshabilitado}
          className="chat-send-button"
          aria-label="Enviar mensaje"
        >
          {deshabilitado ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : 'Enviar'}
        </button>
      </form>
      <p className="chat-disclaimer">MARC-IA puede cometer errores. Verifica la información importante.</p>
    </div>
  );
}
