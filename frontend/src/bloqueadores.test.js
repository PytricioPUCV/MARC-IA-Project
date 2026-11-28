// @vitest-environment node
// La app no debe depender de nada que un bloqueador de contenido pueda cortar.
// Lee los archivos del disco: Vitest entrega los .css vacíos al importarlos.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const SRC = new URL('./', import.meta.url);
const leer = (ruta) => readFileSync(new URL(ruta, SRC), 'utf8');
const archivos = readdirSync(SRC, { recursive: true }).map((ruta) => ruta.replaceAll('\\', '/'));

// Reglas de las listas que Brave Shields trae activas. En desarrollo, Vite sirve cada
// archivo por separado: si una regla coincide con su ruta, se bloquea y la app queda en blanco.
// No es la lista completa: agrega aquí cualquier regla que vuelva a causar el problema.
const REGLAS = [
  // "Cookie notice blocker" (la que bloqueó components/PrivacyPolicy.jsx)
  '/privacypolicy.js',
  '/privacy_policy.js',
  '/newprivacypolicy.js',
];

describe('bloqueadores de contenido', () => {
  test('ningún archivo de la app coincide con una regla de bloqueo conocida', () => {
    expect(archivos.length).toBeGreaterThan(30);
    const bloqueados = archivos.filter((ruta) => {
      const url = `/${ruta}`.toLowerCase();
      return REGLAS.some((regla) => url.includes(regla));
    });
    expect(bloqueados).toEqual([]);
  });

  test('el HTML no pide hojas de estilo, fuentes ni scripts a otros dominios', () => {
    const html = leer('../index.html');
    expect(html).toContain('<div id="root">');
    expect(html.match(/<(?:link|script)\b[^>]*(?:href|src)=["'](?:https?:)?\/\/[^"']+/gi)).toBeNull();
  });

  test('los estilos no cargan nada de otros dominios', () => {
    const hojas = archivos.filter((ruta) => ruta.endsWith('.css'));
    expect(hojas.length).toBeGreaterThan(5);
    const externas = hojas.filter((ruta) =>
      /(?:@import\s+(?:url\()?|url\()\s*["']?(?:https?:)?\/\//i.test(leer(ruta)));
    expect(externas).toEqual([]);
  });

  test('las dos familias del diseño se sirven desde el repositorio', () => {
    expect(leer('index.css')).toContain('./styles/fonts.css');
    const css = leer('styles/fonts.css');
    for (const familia of ['Atkinson Hyperlegible Next', 'Barlow Semi Condensed']) {
      expect(css).toContain(`font-family: '${familia}'`);
    }
    const referidos = [...css.matchAll(/url\('\.\.\/(assets\/fonts\/[^']+)'\)/g)].map((m) => m[1]);
    expect(referidos.length).toBeGreaterThanOrEqual(4);
    expect(referidos.filter((ruta) => !archivos.includes(ruta))).toEqual([]);
  });
});
