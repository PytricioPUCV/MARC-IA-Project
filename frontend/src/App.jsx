import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider } from './contexts/AuthContext';
import { useAuth } from './contexts/useAuth';
import PrivateRoute from './components/PrivateRoute';
import AdminRoute from './components/AdminRoute';
import LandingPage from './pages/LandingPage';
import ChatDashboard from './pages/ChatDashboard';
import UserProfile from './pages/UserProfile';
import AdminDashboard from './pages/AdminDashboard';
import SuggestionsPage from './pages/SuggestionsPage';
import CotizacionPage from './pages/CotizacionPage';
import CotizacionResultPage from './pages/CotizacionResultPage';
import PrivacyPage from './pages/PrivacyPage';
import PrivacyRequestPage from './pages/PrivacyRequestPage';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID;

/* ─── Public Route ──────────────────────────
   If the user is already authenticated,
   skip the Landing and go straight to /chat.
   ──────────────────────────────────────────── */
function PublicRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <span className="w-10 h-10 border-3 border-link/40 border-t-link rounded-full animate-spin" />
          <p className="text-ink-soft text-sm">Cargando…</p>
        </div>
      </div>
    );
  }

  return user ? <Navigate to="/chat" replace /> : children;
}

/* ─── App ───────────────────────────────── */
function App() {
  return (
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public — Landing (redirects to /chat if logged in) */}
            <Route
              path="/"
              element={
                <PublicRoute>
                  <LandingPage />
                </PublicRoute>
              }
            />

            {/* Public Info — Landing page viewable even if logged in */}
            <Route
              path="/info"
              element={<LandingPage />}
            />

            {/* Public — Cotización */}
            <Route path="/cotizacion" element={<CotizacionPage />} />
            <Route path="/cotizacion/resultado" element={<CotizacionResultPage />} />

            {/* Public — Privacidad: con o sin sesión */}
            <Route path="/privacidad" element={<PrivacyPage />} />
            <Route path="/privacidad/solicitud" element={<PrivacyRequestPage />} />

            {/* Private — Chat Dashboard */}
            <Route
              path="/chat"
              element={
                <PrivateRoute>
                  <ChatDashboard />
                </PrivateRoute>
              }
            />

            {/* Private — User Profile */}
            <Route
              path="/profile"
              element={
                <PrivateRoute>
                  <UserProfile />
                </PrivateRoute>
              }
            />

            {/* Private — Suggestions */}
            <Route
              path="/suggestions"
              element={
                <PrivateRoute>
                  <SuggestionsPage />
                </PrivateRoute>
              }
            />

            {/* Admin — Protected Admin Panel */}
            <Route
              path="/admin"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/documents"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />
            <Route
              path="/admin/documents/:path/*"
              element={
                <AdminRoute>
                  <AdminDashboard />
                </AdminRoute>
              }
            />

            {/* Catch-all — redirect to root */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </GoogleOAuthProvider>
  );
}

export default App;
