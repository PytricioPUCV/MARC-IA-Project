import { useCallback, useEffect, useState } from 'react';
import { formatDateTime } from '../lib/format';
import { TIPOS_SOLICITUD } from '../lib/privacy';
import { apiFetch } from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';
const LIMITE = 20;
const FILTROS = [['pendiente', 'Pendientes'], ['resuelta', 'Resueltas']];

function Solicitud({ item, onResolver, resolviendo }) {
  const tipo = TIPOS_SOLICITUD[item.request_type]?.split(':')[0] ?? item.request_type;

  return (
    <article className="rounded-md border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-lg font-bold">{tipo}</h3>
        <span className="text-sm text-ink-soft">{formatDateTime(item.created_at)}</span>
      </div>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm">
        <a href={`mailto:${item.contact_email}`} className="text-link underline underline-offset-2 break-all">
          {item.contact_email}
        </a>
        <span className={`rounded px-2 py-0.5 ${item.verified ? 'bg-success-soft text-success' : 'bg-warning-soft text-warning'}`}>
          {item.verified ? 'Enviada con sesión iniciada' : 'Correo sin verificar'}
        </span>
      </p>
      <p className="mt-3 whitespace-pre-wrap break-words">{item.description}</p>

      {item.status === 'resuelta' ? (
        <p className="mt-3 text-sm text-ink-soft">
          Resuelta el {formatDateTime(item.resolved_at)}
          {item.resolved_by ? ` por ${item.resolved_by}` : ''}
        </p>
      ) : (
        <button
          type="button"
          onClick={() => onResolver(item)}
          disabled={resolviendo}
          className="mt-3 min-h-11 rounded-md bg-primary px-4 text-on-primary font-bold cursor-pointer disabled:opacity-50"
        >
          Marcar como resuelta
        </button>
      )}
    </article>
  );
}

/** Solicitudes de privacidad, separadas de las sugerencias. */
export default function AdminPrivacidad({ token }) {
  const [filtro, setFiltro] = useState('pendiente');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [resolviendo, setResolviendo] = useState(null);

  const cargar = useCallback(() => (
    apiFetch(`${API_BASE}/api/admin/privacy-requests?status=${filtro}&page=${page}&limit=${LIMITE}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (response) => {
        if (!response.ok) throw new Error('respuesta no válida');
        setData(await response.json());
        setError(null);
      })
      .catch(() => setError('No se pudieron cargar las solicitudes.'))
      .finally(() => setLoading(false))
  ), [token, filtro, page]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const ir = (nuevoFiltro, nuevaPagina) => {
    if (nuevoFiltro === filtro && nuevaPagina === page) return;
    setLoading(true);
    setData({ items: [], total: 0 });
    setFiltro(nuevoFiltro);
    setPage(nuevaPagina);
  };

  const resolver = async (item) => {
    if (!window.confirm(`¿Marcar como resuelta la solicitud de ${item.contact_email}?`)) return;
    setResolviendo(item.id);
    try {
      const response = await apiFetch(`${API_BASE}/api/admin/privacy-requests/${item.id}/resolver`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error('respuesta no válida');
      // Si era la única de la página, se vuelve a la anterior.
      if (data.items.length === 1 && page > 1) ir(filtro, page - 1);
      else await cargar();
    } catch {
      setError('No se pudo marcar la solicitud como resuelta.');
    } finally {
      setResolviendo(null);
    }
  };

  const paginas = Math.max(1, Math.ceil(data.total / LIMITE));

  return (
    <section className="text-ink">
      <h2 className="text-2xl font-bold">Solicitudes de privacidad</h2>
      <p className="mt-1 mb-4 text-sm text-ink-soft">
        No se publican ni se indexan. Marcar una como resuelta no envía correos ni modifica datos:
        responde al correo indicado y, si no está verificado, confirma la identidad antes de entregar
        o borrar información.
      </p>

      <div className="mb-4 flex gap-2">
        {FILTROS.map(([valor, nombre]) => (
          <button
            type="button"
            key={valor}
            aria-pressed={filtro === valor}
            onClick={() => ir(valor, 1)}
            className={`min-h-11 rounded-md border px-4 cursor-pointer ${filtro === valor ? 'border-primary bg-primary text-on-primary font-bold' : 'border-line-strong'}`}
          >
            {nombre}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mb-4 rounded-md bg-danger-soft text-danger px-3 py-2">{error}</p>}

      {loading ? (
        <p role="status" className="text-ink-soft">Cargando…</p>
      ) : data.items.length === 0 ? (
        !error && <p className="text-ink-soft">No hay solicitudes {filtro === 'pendiente' ? 'pendientes' : 'resueltas'}.</p>
      ) : (
        <>
          <p className="mb-3 text-sm text-ink-soft">{data.total} en total</p>
          <div className="space-y-3">
            {data.items.map((item) => (
              <Solicitud key={item.id} item={item} onResolver={resolver} resolviendo={resolviendo === item.id} />
            ))}
          </div>
        </>
      )}

      {paginas > 1 && (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-center gap-3">
          <button type="button" onClick={() => ir(filtro, page - 1)} disabled={page === 1} className="min-h-11 rounded-md border border-line-strong px-3 disabled:opacity-50">
            Anterior
          </button>
          <span className="text-sm">{page} de {paginas}</span>
          <button type="button" onClick={() => ir(filtro, page + 1)} disabled={page >= paginas} className="min-h-11 rounded-md border border-line-strong px-3 disabled:opacity-50">
            Siguiente
          </button>
        </nav>
      )}
    </section>
  );
}
