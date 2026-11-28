const SUGERENCIAS = [
  ['Fechas', '¿Cuándo es la inscripción de ramos?'],
  ['Lugares', '¿Dónde queda la biblioteca?'],
  ['Becas', '¿Cómo postulo a una beca?'],
  ['Admisión', '¿Cuáles son los requisitos de admisión?'],
];

/** Conversación vacía: un directorio de preguntas para empezar. */
export default function EmptyState({ onSuggestionClick }) {
  return (
    <div className="empty">
      <h1>¿Qué necesitas saber?</h1>
      <p>Pregunta sobre la PUCV. Cada respuesta se arma con los documentos de la universidad.</p>
      <ul>
        {SUGERENCIAS.map(([tema, pregunta]) => (
          <li key={pregunta}>
            <button type="button" onClick={() => onSuggestionClick(pregunta)}>
              <span className="empty-topic">{tema}</span>
              <span>{pregunta}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
