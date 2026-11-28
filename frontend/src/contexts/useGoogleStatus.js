import { createContext, useContext } from 'react';

/** Estado del script de Google: 'cargando', 'listo' o 'bloqueado'. */
export const GoogleStatusContext = createContext('cargando');

export function useGoogleStatus() {
  return useContext(GoogleStatusContext);
}
