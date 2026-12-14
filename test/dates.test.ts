import { describe, expect, it } from 'vitest';
import { addDays, addMonths, daysBetween, monthsBetween, parseMonth, shiftMonth, todayInMexicoCity } from '../src/dates.ts';
import { DateInputError } from '../src/index.ts';

describe('dates', () => {
  it('adds months clamping to the end of the month', () => {
    expect(addMonths('2025-01-31', 1)).toBe('2025-02-28');
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2025-12-17', 1)).toBe('2026-01-17');
    expect(addMonths('2025-03-17', -3)).toBe('2024-12-17');
  });

  it('adds days across years', () => {
    expect(addDays('2025-12-31', 1)).toBe('2026-01-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2000-03-01', -1)).toBe('2000-02-29');
    expect(addDays('1900-03-01', -1)).toBe('1900-02-28');
  });

  it('counts days', () => {
    expect(daysBetween('2025-01-01', '2026-01-01')).toBe(365);
    expect(daysBetween('2024-01-01', '2025-01-01')).toBe(366);
    expect(daysBetween('1970-01-01', '1970-01-01')).toBe(0);
  });

  it('shifts and compares months', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2025-12', 1)).toBe('2026-01');
    expect(monthsBetween('2025-11', '2026-02')).toBe(3);
    expect(() => parseMonth('2026-13')).toThrow(DateInputError);
  });

  it('rejects malformed or impossible dates', () => {
    expect(() => addDays('2025-2-1', 1)).toThrow(DateInputError);
    expect(() => addDays('2025-02-29', 1)).toThrow(DateInputError);
    expect(() => addDays('2025-00-10', 1)).toThrow(DateInputError);
  });

  it('gives today in Mexico City', () => {
    // 2026-12-15 03:00 UTC is still December 14 in Mexico City (UTC-6).
    expect(todayInMexicoCity(new Date('2026-12-15T03:00:00Z'))).toBe('2026-12-14');
  });
});
