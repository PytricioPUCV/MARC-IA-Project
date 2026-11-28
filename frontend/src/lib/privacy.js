/** Tipos de solicitud de privacidad; las claves son las que acepta el backend. */
export const TIPOS_SOLICITUD = {
  acceso: 'Acceso: saber qué datos míos se guardan',
  rectificacion: 'Rectificación: corregir un dato',
  cancelacion: 'Cancelación: borrar mis datos',
  oposicion: 'Oposición: dejar de usar mis datos para algo',
  portabilidad: 'Portabilidad: recibir una copia de mis datos',
  otra: 'Otra consulta sobre privacidad',
};

export const LARGO_MINIMO = 10;
export const LARGO_MAXIMO = 5000;
