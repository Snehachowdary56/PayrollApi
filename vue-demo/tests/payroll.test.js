import { describe, expect, it } from 'vitest';
import { calculatePayStub, weekStart, weeklyHours } from '../src/payroll.js';

const days = (start, hours) => hours.map((h, i) => {
  const d = new Date(start + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + i);
  return { date: d.toISOString().slice(0, 10), hours: h };
}).filter((d) => d.hours > 0);

describe('payroll rules (same cases as the C# and T-SQL tests)', () => {
  it('pays overtime per Monday-to-Sunday week', () => {
    const s = calculatePayStub(31.37, days('2026-01-05', [10, 10, 10, 10, 10, 5, 0, 8, 8, 8, 8, 8, 0, 0]), '2026-01-05', '2026-01-18');
    expect(s.regularHours).toBe(80);
    expect(s.overtimeHours).toBe(15);
    expect(s.regularPay).toBe(2509.6);
    expect(s.overtimePay).toBe(705.83);
    expect(s.grossPay).toBe(3215.43);
    expect(s.taxDeduction).toBe(643.09);
    expect(s.netPay).toBe(2572.34);
  });

  it('counts Sunday in the week that started on Monday', () => {
    expect(weekStart('2026-01-11')).toBe('2026-01-05');
    expect(weekStart('2026-01-12')).toBe('2026-01-12');
    const w = weeklyHours(days('2026-01-05', [0, 0, 0, 0, 12, 12, 12, 12, 12, 12, 12]), '2026-01-05', '2026-01-18');
    expect(w).toEqual([{ week: '2026-01-05', hours: 36 }, { week: '2026-01-12', hours: 48 }]);
  });

  it('only counts days inside the period', () => {
    const s = calculatePayStub(20, days('2026-02-02', [9, 9, 9, 9, 9, 9, 9]), '2026-02-05', '2026-02-08');
    expect(s.regularHours).toBe(36);
    expect(s.overtimeHours).toBe(0);
  });

  it('rejects bad input', () => {
    expect(() => calculatePayStub(0, [], '2026-01-01', '2026-01-02')).toThrow(/greater than zero/);
    expect(() => calculatePayStub(20, [], '2026-01-10', '2026-01-01')).toThrow(/on or after/);
    expect(() => calculatePayStub(20, [{ date: '2026-01-05', hours: 25 }], '2026-01-05', '2026-01-06')).toThrow(/between 0 and 24/);
  });
});
