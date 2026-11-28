import { useId } from 'react';
import { COMPACT, FULL } from './logoShapes';

/** Placa azul marino con la línea dorada, como las señales de los edificios. */
function Plate({ shape, className }) {
  const clip = useId();
  const { width, height, lineY, lineHeight, d } = shape;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label="MARC-IA"
      className={className}
    >
      <clipPath id={clip}>
        <rect width={width} height={height} rx="4" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>
        <rect width={width} height={height} fill="var(--c-plate)" />
        <rect y={lineY} width={width} height={lineHeight} fill="var(--c-gold)" />
        <path d={d} fill="var(--c-on-plate)" />
      </g>
    </svg>
  );
}

/**
 * Logo de MARC-IA.
 * - Por defecto: la placa completa.
 * - `compact`: la placa con "M" (avatar del asistente y espacios pequeños).
 * - `responsive`: compacta en móvil y completa desde 640 px.
 */
export default function Logo({ compact = false, responsive = false, className = '' }) {
  if (responsive) {
    return (
      <>
        <Plate shape={COMPACT} className={`h-9 w-9 shrink-0 sm:hidden ${className}`} />
        <Plate shape={FULL} className={`hidden h-9 w-auto shrink-0 sm:block ${className}`} />
      </>
    );
  }
  if (compact) {
    return <Plate shape={COMPACT} className={`shrink-0 ${className || 'h-9 w-9'}`} />;
  }
  return <Plate shape={FULL} className={`shrink-0 ${className || 'h-9 w-auto'}`} />;
}
