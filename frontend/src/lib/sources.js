/**
 * Nombres legibles para las fuentes de una respuesta.
 *
 * El backend entrega el título como la ruta del documento, por ejemplo
 * "02_Informacion_Academica > Calendario_Academico > 01_Calendario_Academico".
 * Aquí solo cambia cómo se muestra.
 */

const SIGLAS = ['CAE', 'DAE', 'DPD', 'FSCU', 'IBC', 'ICA', 'PUCV'];

// Los nombres de archivo no llevan tildes; estas son las palabras que las usan.
const CON_TILDE = {
  academica: 'académica', academicas: 'académicas', academico: 'académico',
  academicos: 'académicos', ano: 'año', comision: 'comisión', contrasena: 'contraseña',
  creacion: 'creación', credito: 'crédito', formacion: 'formación',
  informacion: 'información', informatica: 'informática', ingenieria: 'ingeniería',
  investigacion: 'investigación', organico: 'orgánico', planeacion: 'planeación',
  politica: 'política', postitulos: 'postítulos', postumos: 'póstumos',
  prestacion: 'prestación', prevencion: 'prevención', reincorporacion: 'reincorporación',
  tecnologicos: 'tecnológicos', titulos: 'títulos', tramites: 'trámites',
};

function corregirPalabra(palabra) {
  const minuscula = palabra.toLowerCase();
  const sigla = SIGLAS.find((s) => s.toLowerCase() === minuscula);
  if (sigla) return sigla;
  const corregida = CON_TILDE[minuscula];
  if (!corregida) return palabra;
  return palabra[0] === minuscula[0] ? corregida : corregida[0].toUpperCase() + corregida.slice(1);
}

function limpiar(tramo) {
  const texto = tramo
    .replace(/(\.md)+$/i, '')
    .replace(/_-_Estudiantes_PUCV$/i, '')
    .replace(/^\d+[._\s-]+/, '')
    .replace(/^TEXTO_/i, '')
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\p{L}+/gu, corregirPalabra);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** { name, category } para mostrar el título de un documento. */
export function readableSource(title = '') {
  const tramos = title.split('>').map((t) => t.trim()).filter(Boolean);
  const archivo = tramos.pop() ?? '';
  const carpeta = tramos.pop() ?? '';
  const category = limpiar(carpeta);

  if (/^reporte_validado_/i.test(archivo)) {
    return { name: 'Reporte validado', category: category || 'Reportes validados' };
  }
  return { name: limpiar(archivo) || 'Documento', category: category === 'General' ? '' : category };
}

/** Un elemento por documento: varios fragmentos del mismo cuentan una sola vez. */
export function uniqueSources(documents = []) {
  const titulos = [...new Set(documents.map((d) => d.titulo))];
  return titulos.map((titulo) => ({ id: titulo, ...readableSource(titulo) }));
}
