import { describe, expect, it } from 'vitest';
import { formatDateTime } from './format';

describe('formatDateTime', () => {
  it('muestra día, mes, año y hora en vez del formato ISO', () => {
    const texto = formatDateTime('2026-11-01T15:30:00');
    expect(texto).toMatch(/1 .*nov.* 2026.*15:30/);
    expect(texto).not.toContain('T');
  });

  it.each([null, undefined, '', 'no-es-una-fecha'])('devuelve un guion con "%s"', (valor) => {
    expect(formatDateTime(valor)).toBe('—');
  });
});
