import ReactMarkdown from 'react-markdown';
import Logo from '../Logo';
import BuildingCard from './BuildingCard';
import Feedback from './Feedback';
import Sources from './Sources';

/**
 * Un turno de la conversación. La pregunta va en un globo a la derecha; la
 * respuesta se lee como un documento, marcada con la línea dorada.
 */
export default function ChatMessage({ mensaje, questionText, apiBase, token, sessionId }) {
  if (mensaje.rol === 'usuario') {
    return (
      <div className="question">
        <span className="sr-only">Tu pregunta: </span>
        <ReactMarkdown>{mensaje.texto}</ReactMarkdown>
      </div>
    );
  }

  return (
    <div className="turn">
      <Logo compact className="turn-avatar" />
      <article className="answer" aria-label="Respuesta de MARC-IA">
        <div className="answer-text">
          <ReactMarkdown>{mensaje.texto}</ReactMarkdown>
        </div>
        <BuildingCard buildingImage={mensaje.buildingImage} apiBase={apiBase} />
        <Sources documents={mensaje.documentos} />
        {questionText && (
          <Feedback
            apiBase={apiBase}
            question={questionText}
            answer={mensaje.texto}
            token={token}
            sessionId={sessionId}
          />
        )}
      </article>
    </div>
  );
}
