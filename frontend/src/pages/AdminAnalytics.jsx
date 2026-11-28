import { useState, useEffect, useCallback } from 'react';
import { apiFetch } from '../lib/session';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/**
 * AdminAnalytics — Dashboard de analiticas y metricas del panel admin.
 * Muestra KPIs, grafico de barras de actividad, consultas fallidas,
 * feedback de usuarios e historial de chat.
 */
export default function AdminAnalytics({ token }) {
  const [summary, setSummary] = useState(null);
  const [failedQueries, setFailedQueries] = useState(null);
  const [feedbackList, setFeedbackList] = useState(null);
  const [chatLogs, setChatLogs] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('overview'); // overview | failed | feedback | logs

  const fetchAll = useCallback(() => {
    const headers = { Authorization: `Bearer ${token}` };

    return Promise.all([
      apiFetch(`${API_BASE}/api/admin/analytics/summary`, { headers }),
      apiFetch(`${API_BASE}/api/admin/analytics/failed-queries?limit=20`, { headers }),
      apiFetch(`${API_BASE}/api/admin/analytics/feedback?limit=20`, { headers }),
      apiFetch(`${API_BASE}/api/admin/analytics/chat-logs?limit=20`, { headers }),
    ])
      .then(async ([summaryRes, failedRes, feedbackRes, logsRes]) => {
        if (!summaryRes.ok) throw new Error('Error cargando resumen');

        setSummary(await summaryRes.json());
        setFailedQueries(await failedRes.json());
        setFeedbackList(await feedbackRes.json());
        setChatLogs(await logsRes.json());
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const reintentar = () => {
    setLoading(true);
    setError(null);
    fetchAll();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <span className="w-8 h-8 border-3 border-marc-primary/30 border-t-marc-primary rounded-full animate-spin" />
        <span className="ml-3 text-marc-text-muted text-sm">Cargando analíticas...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
        {error}
        <button onClick={reintentar} className="ml-3 underline hover:no-underline cursor-pointer">Reintentar</button>
      </div>
    );
  }

  const formatDate = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return d.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit', year: '2-digit' }) +
      ' ' + d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' });
  };

  const fallbackReasonLabel = (reason) => {
    const labels = {
      no_documents: 'Sin documentos',
      fallback_response: 'Respuesta fallback',
    };
    return labels[reason] || reason || '—';
  };

  return (
    <div className="analytics-container">
      {/* Sub-tabs */}
      <div className="analytics-subtabs">
        {[
          { id: 'overview', label: 'Resumen', icon: '📊' },
          { id: 'failed', label: 'Consultas Fallidas', icon: '⚠️', count: summary?.total_fallbacks },
          { id: 'feedback', label: 'Feedback', icon: '💬', count: summary?.total_feedback },
          { id: 'logs', label: 'Historial', icon: '📋', count: summary?.total_queries },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`analytics-subtab ${activeTab === tab.id ? 'analytics-subtab--active' : ''}`}
          >
            <span>{tab.icon}</span>
            <span>{tab.label}</span>
            {tab.count != null && tab.count > 0 && (
              <span className="analytics-subtab-badge">{tab.count}</span>
            )}
          </button>
        ))}
      </div>

      {/* ── Overview Tab ── */}
      {activeTab === 'overview' && summary && (
        <div className="animate-[fade-in_0.3s_ease-out]">
          {/* KPI Cards */}
          <div className="kpi-grid">
            <KpiCard
              icon="💬"
              label="Total Consultas"
              value={summary.total_queries}
              sub={`${summary.queries_today} hoy · ${summary.queries_week} esta semana`}
              gradient="primary"
            />
            <KpiCard
              icon="⚠️"
              label="Tasa de Fallback"
              value={`${summary.fallback_rate}%`}
              sub={`${summary.total_fallbacks} consultas fallidas`}
              gradient={summary.fallback_rate > 30 ? 'danger' : summary.fallback_rate > 15 ? 'warning' : 'success'}
            />
            <KpiCard
              icon="😊"
              label="Satisfacción"
              value={`${summary.satisfaction_rate}%`}
              sub={`👍 ${summary.positive_feedback}  ·  👎 ${summary.negative_feedback}`}
              gradient={summary.satisfaction_rate >= 70 ? 'success' : summary.satisfaction_rate >= 40 ? 'warning' : 'danger'}
            />
            <KpiCard
              icon="👥"
              label="Usuarios Únicos"
              value={summary.unique_users}
              sub="que han usado el chat"
              gradient="accent"
            />
          </div>

          {/* Activity Chart */}
          {summary.daily_stats && summary.daily_stats.length > 0 && (
            <div className="analytics-card mt-6">
              <h3 className="analytics-card-title">Actividad de los últimos 7 días</h3>
              <div className="chart-container">
                <ActivityChart data={summary.daily_stats} />
              </div>
            </div>
          )}

          {/* Feedback Breakdown */}
          {summary.total_feedback > 0 && (
            <div className="analytics-card mt-4">
              <h3 className="analytics-card-title">Distribución de Feedback</h3>
              <FeedbackBar positive={summary.positive_feedback} negative={summary.negative_feedback} />
            </div>
          )}

          {/* Top Fallback Reasons */}
          {summary.top_fallback_reasons && summary.top_fallback_reasons.length > 0 && (
            <div className="analytics-card mt-4">
              <h3 className="analytics-card-title">Motivos de Fallback</h3>
              <div className="space-y-2 mt-3">
                {summary.top_fallback_reasons.map((r, i) => (
                  <div key={i} className="flex items-center justify-between px-3 py-2 rounded-lg bg-marc-surface/50">
                    <span className="text-sm text-marc-text">{fallbackReasonLabel(r.reason)}</span>
                    <span className="text-sm font-semibold text-marc-text-muted">{r.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Failed Queries Tab ── */}
      {activeTab === 'failed' && failedQueries && (
        <div className="animate-[fade-in_0.3s_ease-out]">
          <div className="analytics-card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="analytics-card-title">Consultas Fallidas ({failedQueries.total})</h3>
            </div>
            {failedQueries.items.length === 0 ? (
              <p className="text-marc-text-muted text-sm text-center py-8">
                🎉 No hay consultas fallidas registradas. ¡El asistente está funcionando bien!
              </p>
            ) : (
              <div className="analytics-table-wrapper">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Pregunta</th>
                      <th className="hidden md:table-cell">Motivo</th>
                      <th className="hidden sm:table-cell">Usuario</th>
                      <th>Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {failedQueries.items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="analytics-question" title={item.question}>
                            {item.question.length > 80 ? item.question.slice(0, 80) + '...' : item.question}
                          </span>
                        </td>
                        <td className="hidden md:table-cell">
                          <span className={`analytics-badge ${item.fallback_reason === 'no_documents' ? 'analytics-badge--danger' : 'analytics-badge--warning'}`}>
                            {fallbackReasonLabel(item.fallback_reason)}
                          </span>
                        </td>
                        <td className="hidden sm:table-cell">
                          <span className="text-xs text-marc-text-muted">{item.user_email || '—'}</span>
                        </td>
                        <td>
                          <span className="text-xs text-marc-text-muted whitespace-nowrap">{formatDate(item.created_at)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Feedback Tab ── */}
      {activeTab === 'feedback' && feedbackList && (
        <div className="animate-[fade-in_0.3s_ease-out]">
          <div className="analytics-card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="analytics-card-title">Feedback de Usuarios ({feedbackList.total})</h3>
            </div>
            {feedbackList.items.length === 0 ? (
              <p className="text-marc-text-muted text-sm text-center py-8">
                No hay feedback registrado aún.
              </p>
            ) : (
              <div className="analytics-table-wrapper">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th style={{ width: '3rem' }}>Tipo</th>
                      <th>Pregunta</th>
                      <th className="hidden md:table-cell">Comentario</th>
                      <th className="hidden sm:table-cell">Usuario</th>
                      <th>Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {feedbackList.items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className={`text-lg ${item.feedback_type === 'positive' ? '' : ''}`}>
                            {item.feedback_type === 'positive' ? '👍' : '👎'}
                          </span>
                        </td>
                        <td>
                          <span className="analytics-question" title={item.question}>
                            {item.question.length > 60 ? item.question.slice(0, 60) + '...' : item.question}
                          </span>
                        </td>
                        <td className="hidden md:table-cell">
                          <span className="text-xs text-marc-text-muted">
                            {item.comment || '—'}
                          </span>
                        </td>
                        <td className="hidden sm:table-cell">
                          <span className="text-xs text-marc-text-muted">{item.user_email || '—'}</span>
                        </td>
                        <td>
                          <span className="text-xs text-marc-text-muted whitespace-nowrap">{formatDate(item.created_at)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Chat Logs Tab ── */}
      {activeTab === 'logs' && chatLogs && (
        <div className="animate-[fade-in_0.3s_ease-out]">
          <div className="analytics-card">
            <div className="flex items-center justify-between mb-4">
              <h3 className="analytics-card-title">Historial de Chat ({chatLogs.total})</h3>
            </div>
            {chatLogs.items.length === 0 ? (
              <p className="text-marc-text-muted text-sm text-center py-8">
                No hay registros de chat aún.
              </p>
            ) : (
              <div className="analytics-table-wrapper">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Pregunta</th>
                      <th className="hidden md:table-cell">Respuesta</th>
                      <th>Estado</th>
                      <th className="hidden sm:table-cell">Usuario</th>
                      <th>Fecha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chatLogs.items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <span className="analytics-question" title={item.question}>
                            {item.question.length > 50 ? item.question.slice(0, 50) + '...' : item.question}
                          </span>
                        </td>
                        <td className="hidden md:table-cell">
                          <span className="text-xs text-marc-text-muted" title={item.answer}>
                            {item.answer.length > 60 ? item.answer.slice(0, 60) + '...' : item.answer}
                          </span>
                        </td>
                        <td>
                          {item.is_fallback ? (
                            <span className="analytics-badge analytics-badge--danger">Fallback</span>
                          ) : (
                            <span className="analytics-badge analytics-badge--success">OK</span>
                          )}
                        </td>
                        <td className="hidden sm:table-cell">
                          <span className="text-xs text-marc-text-muted">{item.user_email || '—'}</span>
                        </td>
                        <td>
                          <span className="text-xs text-marc-text-muted whitespace-nowrap">{formatDate(item.created_at)}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}


/* ─── KPI Card Component ─── */
function KpiCard({ icon, label, value, sub, gradient }) {
  const gradientClasses = {
    primary: 'kpi-card--primary',
    success: 'kpi-card--success',
    warning: 'kpi-card--warning',
    danger: 'kpi-card--danger',
    accent: 'kpi-card--accent',
  };

  return (
    <div className={`kpi-card ${gradientClasses[gradient] || ''}`}>
      <div className="kpi-card-header">
        <span className="kpi-card-icon">{icon}</span>
        <span className="kpi-card-label">{label}</span>
      </div>
      <div className="kpi-card-value">{value}</div>
      <div className="kpi-card-sub">{sub}</div>
    </div>
  );
}


/* ─── Activity Bar Chart (Pure CSS) ─── */
function ActivityChart({ data }) {
  const maxVal = Math.max(...data.map((d) => d.queries), 1);

  return (
    <div className="activity-chart">
      {data.map((day, i) => (
        <div key={i} className="activity-chart-bar-group">
          <div className="activity-chart-bar-container">
            <div
              className="activity-chart-bar"
              style={{ height: `${(day.queries / maxVal) * 100}%` }}
              title={`${day.queries} consultas`}
            >
              {day.fallbacks > 0 && (
                <div
                  className="activity-chart-bar-fallback"
                  style={{ height: `${(day.fallbacks / Math.max(day.queries, 1)) * 100}%` }}
                  title={`${day.fallbacks} fallbacks`}
                />
              )}
            </div>
          </div>
          <span className="activity-chart-label">{day.label}</span>
          <span className="activity-chart-count">{day.queries}</span>
        </div>
      ))}
    </div>
  );
}


/* ─── Feedback Bar Chart ─── */
function FeedbackBar({ positive, negative }) {
  const total = positive + negative;
  const posPercent = total > 0 ? (positive / total) * 100 : 50;

  return (
    <div className="mt-3">
      <div className="flex justify-between text-xs text-marc-text-muted mb-2">
        <span>👍 {positive} positivos ({Math.round(posPercent)}%)</span>
        <span>👎 {negative} negativos ({Math.round(100 - posPercent)}%)</span>
      </div>
      <div className="feedback-progress-bar">
        <div
          className="feedback-progress-fill--positive"
          style={{ width: `${posPercent}%` }}
        />
        <div
          className="feedback-progress-fill--negative"
          style={{ width: `${100 - posPercent}%` }}
        />
      </div>
    </div>
  );
}
