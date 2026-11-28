import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Eye, User, Mail, Shield, Accessibility,
  LogOut, Trash2, AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import { apiFetch } from '../lib/session';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:8000';

/* ═══════════════════════════════════════════
   DELETE CONFIRMATION MODAL
   ═══════════════════════════════════════════ */
function DeleteModal({ open, onClose, onConfirm, loading }) {
  if (!open) return null;

  return (
    <div
      className="profile-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
    >
      <div
        className="profile-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Icon */}
        <div className="profile-modal-icon">
          <AlertTriangle size={28} />
        </div>

        <h3 id="delete-modal-title" className="profile-modal-title">
          ¿Eliminar tu cuenta permanentemente?
        </h3>

        <p className="profile-modal-body">
          Esta acción <strong>no se puede deshacer</strong>. Se borrarán permanentemente tus conversaciones, preferencias, consultas
          registradas, calificaciones y sugerencias. Las sugerencias ya aprobadas
          permanecen sin tu correo.
        </p>

        <div className="profile-modal-note">
          <Shield size={14} />
          <span>
            Tu cuenta institucional de Google <strong>no será afectada</strong>.
          </span>
        </div>

        <div className="profile-modal-actions">
          <button
            onClick={onClose}
            disabled={loading}
            className="profile-btn profile-btn-cancel"
            id="delete-modal-cancel"
          >
            Cancelar
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="profile-btn profile-btn-delete"
            id="delete-modal-confirm"
          >
            {loading ? (
              <span className="profile-btn-spinner" />
            ) : (
              <>
                <Trash2 size={14} />
                Sí, eliminar mi cuenta
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   TOGGLE SWITCH (controlled)
   ═══════════════════════════════════════════ */
function ToggleSwitch({ checked, onChange, disabled, id }) {
  return (
    <button
      id={id}
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`profile-toggle ${checked ? 'profile-toggle--on' : ''} ${disabled ? 'profile-toggle--disabled' : ''}`}
    >
      <span className="profile-toggle-knob" />
    </button>
  );
}

/* ═══════════════════════════════════════════
   USER PROFILE PAGE
   ═══════════════════════════════════════════ */
export default function UserProfile() {
  const { user, token, logout, updateUser, deleteAccount } = useAuth();
  const navigate = useNavigate();

  const [reducedMobility, setReducedMobility] = useState(
    () => user?.reduced_mobility ?? localStorage.getItem('marc-ia-accessibility') === 'true'
  );
  const [togglingPref, setTogglingPref] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  /* ─── Toggle reduced mobility ─── */
  const handleMobilityToggle = async (value) => {
    const previous = reducedMobility;
    setReducedMobility(value); // optimistic

    setTogglingPref(true);
    try {
      const res = await apiFetch(`${API_BASE}/api/user/preferences`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reduced_mobility: value }),
      });

      if (!res.ok) throw new Error();

      // Sync local stores
      updateUser({ reduced_mobility: value });
      localStorage.setItem('marc-ia-accessibility', String(value));
    } catch {
      setReducedMobility(previous); // rollback
    } finally {
      setTogglingPref(false);
    }
  };

  /* ─── Delete account ─── */
  const handleDeleteConfirm = async () => {
    setDeleting(true);
    try {
      await deleteAccount();
      navigate('/', { replace: true });
    } catch {
      setDeleting(false);
    }
  };

  /* ─── Logout ─── */
  const handleLogout = () => {
    logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="profile-layout">
      {/* ── Header ── */}
      <header className="profile-header">
        <button
          onClick={() => navigate('/chat')}
          className="profile-back-btn"
          id="profile-back-button"
          aria-label="Volver al chat"
        >
          <ArrowLeft size={18} />
          <span className="profile-back-label">Volver</span>
        </button>

        <div className="profile-brand">
          <Logo responsive />
        </div>

        {/* spacer for centering */}
        <div className="flex justify-end" style={{ width: '4.5rem' }}>
          <ThemeToggle />
        </div>
      </header>

      {/* ── Content ── */}
      <main className="profile-main">
        <div className="profile-container">

          {/* ── Section: Identity ── */}
          <section className="profile-card" id="profile-identity-section">
            <div className="profile-card-header">
              <User size={16} className="profile-card-icon" />
              <h2 className="profile-card-title">Información personal</h2>
            </div>

            <div className="profile-identity">
              <img
                src={user?.picture}
                alt={user?.name}
                className="profile-avatar"
                referrerPolicy="no-referrer"
              />
              <div className="profile-identity-info">
                <p className="profile-name">{user?.name}</p>
                <div className="profile-email-row">
                  <Mail size={13} className="profile-email-icon" />
                  <span className="profile-email">{user?.email}</span>
                </div>
              </div>
            </div>

            <div className="profile-readonly-note">
              <Shield size={13} />
              <span>Información gestionada por tu cuenta Google institucional</span>
            </div>
            <div className="profile-readonly-note">
              <Eye size={13} />
              <span>Los administradores de MARC-IA pueden ver tus consultas, calificaciones y sugerencias junto a tu correo.</span>
            </div>
          </section>

          {/* ── Section: Preferences ── */}
          <section className="profile-card" id="profile-preferences-section">
            <div className="profile-card-header">
              <Accessibility size={16} className="profile-card-icon" />
              <h2 className="profile-card-title">Preferencias</h2>
            </div>

            <div className="profile-pref-row">
              <div className="profile-pref-info">
                <p className="profile-pref-label">Movilidad reducida</p>
                <p className="profile-pref-desc">
                  MARC-IA priorizará rutas accesibles y ascensores al
                  indicarte ubicaciones dentro del campus.
                </p>
              </div>
              <ToggleSwitch
                id="reduced-mobility-toggle"
                checked={reducedMobility}
                onChange={handleMobilityToggle}
                disabled={togglingPref}
              />
            </div>
          </section>

          {/* ── Section: Privacy ── */}
          <section className="profile-card" id="profile-privacy-section">
            <div className="profile-card-header">
              <Shield size={16} className="profile-card-icon" />
              <h2 className="profile-card-title">Privacidad</h2>
            </div>
            <div className="flex flex-col items-start gap-3 text-sm">
              <Link to="/privacidad" className="text-link underline underline-offset-2">
                Política de privacidad
              </Link>
              <Link to="/privacidad/solicitud" className="text-link underline underline-offset-2">
                Enviar una solicitud de privacidad
              </Link>
            </div>
          </section>

          {/* ── Section: Danger Zone ── */}
          <section className="profile-card profile-card--danger" id="profile-danger-section">
            <div className="profile-card-header">
              <AlertTriangle size={16} className="profile-danger-icon" />
              <h2 className="profile-card-title profile-danger-title">
                Zona de peligro
              </h2>
            </div>

            <div className="profile-danger-actions">
              {/* Logout */}
              <div className="profile-danger-row">
                <div>
                  <p className="profile-danger-label">Cerrar sesión</p>
                  <p className="profile-danger-desc">
                    Saldrás de MARC-IA en este dispositivo.
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  className="profile-btn profile-btn-logout"
                  id="profile-logout-button"
                >
                  <LogOut size={15} />
                  Cerrar sesión
                </button>
              </div>

              <hr className="profile-danger-divider" />

              {/* Delete account */}
              <div className="profile-danger-row">
                <div>
                  <p className="profile-danger-label">Eliminar cuenta</p>
                  <p className="profile-danger-desc">
                    Se borrarán permanentemente tu cuenta y tus datos en MARC-IA. Las sugerencias
                    ya aprobadas permanecen sin tu correo. Tu cuenta de Google no se verá afectada.
                  </p>
                </div>
                <button
                  onClick={() => setShowDeleteModal(true)}
                  className="profile-btn profile-btn-delete-outline"
                  id="profile-delete-button"
                >
                  <Trash2 size={15} />
                  Eliminar cuenta
                </button>
              </div>
            </div>
          </section>

        </div>
      </main>

      {/* Delete confirmation modal */}
      <DeleteModal
        open={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDeleteConfirm}
        loading={deleting}
      />
    </div>
  );
}
