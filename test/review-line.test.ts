/** The line under the disclaimer names only the marks this calculator prints, in each language. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { t } from '../web/src/i18n.ts';

const read = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const source = ['src/actualizacion.ts', 'src/interes.ts', 'src/multas.ts', 'web/src/supuestos.ts'].map(read).join('\n').toLowerCase();

describe('what the marks mean and where to report an error', () => {
  it.each([
    ['es', ['[SUPUESTO]']],
    ['en', ['[ASSUMPTION]']],
  ] as const)('%s: %j', (locale, marks) => {
    const line = t(locale, 'review.body') + t(locale, 'review.link') + t(locale, 'review.tail');
    for (const mark of marks) {
      expect(line).toContain(mark);
      expect(source).toContain(mark.toLowerCase());
    }
    expect(line.includes('[')).toBe(marks.some((m) => m.startsWith('[')));
    expect(line).toMatch(/datos personales|personal data/);
  });

  it('links to the issues of this repository', () => {
    expect(read('web/src/render.ts')).toContain('https://github.com/BEG-lag/actualiza-mx/issues/new');
  });
});
