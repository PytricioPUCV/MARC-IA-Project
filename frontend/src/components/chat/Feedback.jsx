import { useEffect, useId, useState } from 'react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { apiFetch } from '../../lib/session';

function FeedbackModal({ onClose, onSubmit, feedbackType }) {
  const [rating, setRating] = useState(7);
  const [comment, setComment] = useState('');
  const titleId = useId();

  useEffect(() => {
    const alTeclear = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [onClose]);

  return (
    <div className="feedback-modal-overlay">
      <div className="feedback-modal" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <h3 id={titleId} className="feedback-modal-title">
          {feedbackType === 'positive' ? '¡Qué bueno que te sirvió! 👍' : 'Ayúdanos a mejorar 👎'}
        </h3>
        <p className="feedback-modal-subtitle">Por favor evalúa la respuesta (1 al 7)</p>

        <div className="rating-selector">
          {[1, 2, 3, 4, 5, 6, 7].map((num) => (
            <button
              type="button"
              key={num}
              autoFocus={num === 7}
              aria-pressed={rating === num}
              onClick={() => setRating(num)}
              className={`rating-btn ${rating === num ? 'active' : ''}`}
            >
              {num}
            </button>
          ))}
        </div>

        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          aria-label="Comentario opcional"
          placeholder="Comentario opcional..."
          className="feedback-textarea"
          maxLength={2000}
        />

        <div className="feedback-modal-actions">
          <button type="button" onClick={onClose} className="feedback-btn-cancel">Cancelar</button>
          <button type="button" onClick={() => onSubmit(rating, comment)} className="feedback-btn-submit">
            Enviar Feedback
          </button>
        </div>
      </div>
    </div>
  );
}

const OPCIONES = [
  { type: 'positive', label: 'Me sirvió', Icon: ThumbsUp },
  { type: 'negative', label: 'No me sirvió', Icon: ThumbsDown },
];

/** Calificación de una respuesta. */
export default function Feedback({ apiBase, question, answer, token, sessionId }) {
  const [selected, setSelected] = useState(null); // 'positive' | 'negative' | null
  const [sending, setSending] = useState(false);
  const [pendingType, setPendingType] = useState(null);

  const openModal = (type) => {
    if (selected || sending) return;
    setPendingType(type);
  };

  const submit = async (rating, comment) => {
    const type = pendingType;
    setPendingType(null);
    if (selected || sending) return;
    setSending(true);
    setSelected(type);

    try {
      await apiFetch(`${apiBase}/api/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          question,
          answer,
          feedback_type: type,
          rating,
          comment,
          session_id: sessionId,
        }),
      });
    } catch {
      // Silently fail — feedback is non-critical
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div className="feedback-buttons">
        {OPCIONES.map(({ type, label, Icon }) => (
          <button
            type="button"
            key={type}
            onClick={() => openModal(type)}
            disabled={selected !== null}
            aria-pressed={selected === type}
            className={`feedback-btn ${selected === type ? `feedback-btn--${type}-active` : ''} ${selected && selected !== type ? 'feedback-btn--dimmed' : ''}`}
          >
            <Icon size={16} aria-hidden="true" />
            {label}
          </button>
        ))}
        <span role="status" className="feedback-thanks">
          {selected ? '¡Gracias por tu feedback!' : ''}
        </span>
      </div>

      {pendingType && (
        <FeedbackModal
          feedbackType={pendingType}
          onClose={() => setPendingType(null)}
          onSubmit={submit}
        />
      )}
    </>
  );
}
