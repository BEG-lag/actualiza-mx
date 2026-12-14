/** A remark attached to a result, in both interface languages. */
export interface Notice {
  /** Stable identifier, for tests and for callers that want their own wording. */
  readonly code: string;
  /** `warning` when the number depends on a missing datum or an assumption the user must check. */
  readonly level: 'info' | 'warning';
  readonly es: string;
  readonly en: string;
}

export type Locale = 'es' | 'en';

export function notice(code: string, level: Notice['level'], es: string, en: string): Notice {
  return { code, level, es, en };
}

/** Thrown for inputs the calculators cannot work with (bad dates, negative amounts). */
export class CalculationInputError extends RangeError {
  override name = 'CalculationInputError';
  readonly es: string;
  readonly en: string;
  constructor(es: string, en: string) {
    super(es);
    this.es = es;
    this.en = en;
  }
}
