import { useEffect, useState } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { GoogleStatusContext } from './useGoogleStatus';

// Si en este plazo el script no cargó ni falló, se da por bloqueado.
const ESPERA_MS = 10_000;

/**
 * Proveedor de Google OAuth que además informa si el script llegó a cargar:
 * un bloqueador de contenido o la red pueden impedirlo.
 */
export default function GoogleProvider({ clientId, children }) {
  const [estado, setEstado] = useState('cargando');

  useEffect(() => {
    const espera = setTimeout(
      () => setEstado((actual) => (actual === 'cargando' ? 'bloqueado' : actual)),
      ESPERA_MS,
    );
    return () => clearTimeout(espera);
  }, []);

  const alCargar = () => {
    const google = window.google;
    if (google?.accounts?.oauth2) {
      setEstado('listo');
      return;
    }
    // Un reemplazo incompleto haría fallar a la librería y dejaría la página en blanco.
    if (google?.accounts) google.accounts = undefined;
    setEstado('bloqueado');
  };

  return (
    <GoogleOAuthProvider
      clientId={clientId}
      onScriptLoadSuccess={alCargar}
      onScriptLoadError={() => setEstado('bloqueado')}
    >
      <GoogleStatusContext.Provider value={estado}>{children}</GoogleStatusContext.Provider>
    </GoogleOAuthProvider>
  );
}
