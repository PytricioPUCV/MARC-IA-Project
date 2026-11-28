import { useId, useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { uniqueSources } from '../../lib/sources';

/** Documentos en los que se apoya una respuesta. Plegados por defecto. */
export default function Sources({ documents }) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const sources = uniqueSources(documents);

  if (sources.length === 0) return null;

  return (
    <div className="sources">
      <button
        type="button"
        className="sources-toggle"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((v) => !v)}
      >
        <ChevronRight size={16} aria-hidden="true" className={open ? 'rotate-90' : ''} />
        {open ? 'Ocultar fuentes' : `Ver fuentes (${sources.length})`}
      </button>

      {open && (
        <ol id={listId} className="sources-list">
          {sources.map((source, i) => (
            <li key={source.id}>
              <span className="sources-number" aria-hidden="true">{i + 1}</span>
              <span>
                {source.name}
                {source.category && <small>{source.category}</small>}
              </span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
