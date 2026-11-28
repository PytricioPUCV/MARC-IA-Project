import { useState, useEffect, useCallback } from 'react';
import {
  Phone, Mail, Building2, CheckCircle, Clock,
  XCircle, AlertTriangle, ChevronDown, Loader2,
  Server, Database, Search, Trash2, Edit2
} from 'lucide-react';
import { apiFetch } from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/* ─── Status Badge ─── */
function StatusBadge({ status, type = 'request' }) {
  const configs = {
    request: {
      pendiente: { color: 'text-warning bg-warning-soft border-warning/40', icon: Clock },
      pagada: { color: 'text-link bg-link/10 border-link/40', icon: CheckCircle },
      contactada: { color: 'text-success bg-success-soft border-success/40', icon: CheckCircle },
      cancelada: { color: 'text-danger bg-danger-soft border-danger/40', icon: XCircle },
    },
    payment: {
      pendiente: { color: 'text-warning bg-warning-soft border-warning/40', icon: Clock },
      pagada: { color: 'text-success bg-success-soft border-success/40', icon: CheckCircle },
      fallida: { color: 'text-danger bg-danger-soft border-danger/40', icon: XCircle },
      cancelada: { color: 'text-danger bg-danger-soft border-danger/40', icon: XCircle },
    },
  };

  const cfg = configs[type]?.[status] || { color: 'text-ink-soft bg-canvas border-line', icon: AlertTriangle };
  const Icon = cfg.icon;

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium border ${cfg.color}`}>
      <Icon size={12} />
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

/* ─── Plan Icon ─── */
function PlanIcon({ plan }) {
  const icons = {
    'pequeño': Server,
    'mediano': Database,
    'alto': Building2,
  };
  const Icon = icons[plan] || Server;
  return <Icon size={16} />;
}


/* ═══════════════════════════════════════════
   ADMIN COTIZACIONES
   ═══════════════════════════════════════════ */
export default function AdminCotizaciones({ token }) {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [contactingId, setContactingId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const limit = 15;

  const fetchCotizaciones = useCallback(() => {
    let url = `${API_BASE}/api/admin/cotizaciones?page=${page}&limit=${limit}`;
    if (filter) url += `&status_filter=${filter}`;

    return apiFetch(url, {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error('Error al cargar cotizaciones');

        const data = await res.json();
        setItems(data.items || []);
        setTotal(data.total || 0);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, [token, page, filter]);

  useEffect(() => {
    fetchCotizaciones();
  }, [fetchCotizaciones]);

  const recargar = () => {
    setLoading(true);
    return fetchCotizaciones();
  };

  const cambiarPagina = (nuevaPagina) => {
    if (nuevaPagina === page) return;
    setLoading(true);
    setPage(nuevaPagina);
  };

  const handleContactar = async (id) => {
    setContactingId(id);
    try {
      const res = await apiFetch(`${API_BASE}/api/admin/cotizaciones/${id}/contactar`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Error al actualizar');
      await recargar();
    } catch (err) {
      console.error(err);
    } finally {
      setContactingId(null);
    }
  };

  const handleUpdateStatus = async (id, newStatus) => {
    if (!confirm(`¿Estás seguro de cambiar el estado a ${newStatus}?`)) return;
    setUpdatingId(id);
    try {
      const res = await apiFetch(`${API_BASE}/api/admin/cotizaciones/${id}/estado`, {
        method: 'PATCH',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}` 
        },
        body: JSON.stringify({ status: newStatus })
      });
      if (!res.ok) throw new Error('Error al actualizar estado');
      await recargar();
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Estás seguro de que deseas eliminar esta cotización de forma permanente? Esta acción no se puede deshacer.')) return;
    setDeletingId(id);
    try {
      const res = await apiFetch(`${API_BASE}/api/admin/cotizaciones/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('Error al eliminar');
      await recargar();
    } catch (err) {
      console.error(err);
    } finally {
      setDeletingId(null);
    }
  };

  const totalPages = Math.ceil(total / limit);

  const formatDate = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleDateString('es-CL', {
      day: '2-digit', month: '2-digit', year: 'numeric',
      hour: '2-digit', minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6 animate-[fade-in_0.3s_ease-out]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-ink">Solicitudes de Cotización</h2>
          <p className="text-sm text-ink-soft mt-0.5">
            {total} solicitud{total !== 1 ? 'es' : ''} en total
          </p>
        </div>

        {/* Filter */}
        <div className="flex items-center gap-2">
          <div className="relative">
            <select
              value={filter}
              onChange={(e) => { setLoading(true); setFilter(e.target.value); setPage(1); }}
              className="appearance-none pl-3 pr-8 py-2 rounded-xl bg-canvas border border-line-strong text-sm text-ink-soft focus:text-ink focus:border-link/40 outline-none transition-all cursor-pointer"
            >
              <option value="">Todos los estados</option>
              <option value="pendiente">Pendiente</option>
              <option value="pagada">Pagada</option>
              <option value="contactada">Contactada</option>
              <option value="cancelada">Cancelada</option>
            </select>
            <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
          </div>
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 size={32} className="text-link animate-spin" />
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16">
          <Search size={40} className="text-ink-soft mx-auto mb-3 opacity-50" />
          <p className="text-ink-soft">No hay solicitudes de cotización{filter ? ` con estado "${filter}"` : ''}.</p>
        </div>
      ) : (
        <>
          {/* Cards list */}
          <div className="space-y-3">
            {items.map((item) => {
              const isExpanded = expandedId === item.id;
              return (
                <div
                  key={item.id}
                  className="admin-cotizacion-card"
                >
                  {/* Main row */}
                  <div
                    className="admin-cotizacion-row"
                    onClick={() => setExpandedId(isExpanded ? null : item.id)}
                  >
                    {/* Left — Plan + Contact */}
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="admin-cotizacion-plan-icon">
                        <PlanIcon plan={item.plan_name} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-ink">
                            {item.contact_name}
                          </span>
                          <span className="text-xs text-ink-soft font-medium capitalize">
                            Plan {item.plan_name}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-ink-soft mt-0.5">
                          <Mail size={12} />
                          <span className="truncate">{item.contact_email}</span>
                        </div>
                      </div>
                    </div>

                    {/* Right — Badges + Date */}
                    <div className="flex items-center gap-2 shrink-0">
                      <StatusBadge status={item.payment_status} type="payment" />
                      <StatusBadge status={item.request_status} type="request" />
                      <span className="hidden sm:block text-xs text-ink-soft">
                        {formatDate(item.created_at)}
                      </span>
                      <ChevronDown
                        size={16}
                        className={`text-ink-soft transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                      />
                    </div>
                  </div>

                  {/* Expanded details */}
                  {isExpanded && (
                    <div className="admin-cotizacion-details">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-2">
                          <DetailRow label="Nombre" value={item.contact_name} />
                          <DetailRow label="Email" value={item.contact_email} />
                          <DetailRow label="Institución" value={item.contact_institution || '—'} />
                          <DetailRow label="Teléfono" value={item.contact_phone || '—'} />
                        </div>
                        <div className="space-y-2">
                          <DetailRow label="Plan" value={`Plan ${item.plan_name.charAt(0).toUpperCase() + item.plan_name.slice(1)}`} />
                          <DetailRow label="Monto" value={`$${item.amount?.toLocaleString('es-CL')} CLP`} />
                          <DetailRow label="Fecha" value={formatDate(item.created_at)} />
                          <DetailRow label="ID preferencia" value={item.mp_preference_id?.slice(0, 16) + '...' || '—'} />
                          {item.contacted_by && (
                            <DetailRow label="Contactado por" value={item.contacted_by} />
                          )}
                          {item.contacted_at && (
                            <DetailRow label="Fecha contacto" value={formatDate(item.contacted_at)} />
                          )}
                        </div>
                      </div>

                      {/* Actions */}
                      <div className="mt-4 pt-4 border-t border-line flex flex-wrap gap-3">
                        {item.request_status === 'pagada' && (
                          <button
                            onClick={(e) => { e.stopPropagation(); handleContactar(item.id); }}
                            disabled={contactingId === item.id}
                            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-success-soft border border-success/40 text-success text-sm font-medium hover:bg-success-soft transition-all disabled:opacity-50 cursor-pointer"
                          >
                            {contactingId === item.id ? (
                              <>
                                <Loader2 size={14} className="animate-spin" />
                                Actualizando...
                              </>
                            ) : (
                              <>
                                <Phone size={14} />
                                Marcar como contactado
                              </>
                            )}
                          </button>
                        )}
                        
                        <div className="flex items-center gap-2 relative">
                          <select
                            onChange={(e) => {
                              if (e.target.value) {
                                handleUpdateStatus(item.id, e.target.value);
                                e.target.value = '';
                              }
                            }}
                            disabled={updatingId === item.id}
                            className="appearance-none pl-8 pr-8 py-2 rounded-xl bg-canvas border border-line-strong text-sm text-ink-soft focus:text-ink focus:border-link/40 outline-none transition-all cursor-pointer disabled:opacity-50"
                            defaultValue=""
                          >
                            <option value="" disabled>Cambiar estado...</option>
                            <option value="pendiente">Pendiente</option>
                            <option value="pagada">Pagada</option>
                            <option value="contactada">Contactada</option>
                            <option value="cancelada">Cancelada</option>
                          </select>
                          <Edit2 size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
                          <ChevronDown size={14} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-soft pointer-events-none" />
                        </div>

                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(item.id); }}
                          disabled={deletingId === item.id}
                          className="flex items-center gap-2 px-4 py-2 rounded-xl bg-danger-soft border border-danger/40 text-danger text-sm font-medium hover:bg-danger-soft transition-all disabled:opacity-50 cursor-pointer ml-auto"
                        >
                          {deletingId === item.id ? (
                            <Loader2 size={14} className="animate-spin" />
                          ) : (
                            <Trash2 size={14} />
                          )}
                          Eliminar
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 pt-4">
              <button
                onClick={() => cambiarPagina(Math.max(1, page - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 rounded-lg border border-line text-sm text-ink-soft hover:text-ink hover:border-link/40 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
              >
                Anterior
              </button>
              <span className="text-sm text-ink-soft px-3">
                {page} / {totalPages}
              </span>
              <button
                onClick={() => cambiarPagina(Math.min(totalPages, page + 1))}
                disabled={page === totalPages}
                className="px-3 py-1.5 rounded-lg border border-line text-sm text-ink-soft hover:text-ink hover:border-link/40 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer transition-all"
              >
                Siguiente
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ─── Detail Row Helper ─── */
function DetailRow({ label, value }) {
  return (
    <div className="flex items-start gap-2">
      <span className="text-xs text-ink-soft w-24 shrink-0">{label}</span>
      <span className="text-xs text-ink break-all">{value}</span>
    </div>
  );
}
