/** Tema claro (por defecto) u oscuro. index.html aplica el guardado antes de pintar. */

export const THEME_KEY = 'marc-ia-theme';
const CHANGE_EVENT = 'marc-ia:theme';

export function getTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Sin almacenamiento disponible: el tema dura hasta recargar.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeTheme(listener) {
  window.addEventListener(CHANGE_EVENT, listener);
  return () => window.removeEventListener(CHANGE_EVENT, listener);
}
