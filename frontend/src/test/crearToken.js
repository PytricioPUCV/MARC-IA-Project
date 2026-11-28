/** JWT de prueba con el payload indicado (la firma es ficticia). */
export function crearToken(payload) {
  const codificar = (objeto) => {
    const bytes = new TextEncoder().encode(JSON.stringify(objeto));
    return btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  };
  return `${codificar({ alg: 'HS256' })}.${codificar(payload)}.firma`;
}
