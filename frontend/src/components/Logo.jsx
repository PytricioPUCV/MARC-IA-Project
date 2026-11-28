/**
 * Marca de MARC-IA, en un solo lugar.
 *
 * Es un texto provisional: aquí se conectará la placa en SVG cuando se elija
 * la variante. `compact` es la versión para espacios pequeños y el avatar.
 */
export default function Logo({ compact = false, className = '' }) {
  return (
    <span
      role="img"
      aria-label="MARC-IA"
      className={`font-display font-bold leading-none text-ink ${compact ? 'text-lg' : 'text-2xl'} ${className}`}
    >
      {compact ? 'M' : 'MARC-IA'}
    </span>
  );
}
