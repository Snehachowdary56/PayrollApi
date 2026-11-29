// Same pay rules as PayrollCalculator.cs and the T-SQL procedure usp_CalculatePayStub:
// overtime per calendar week (Monday to Sunday) above 40 hours at 1.5x, flat 20% tax,
// amounts rounded to cents (half away from zero).
export const RULES = { weeklyOvertimeThreshold: 40, overtimeMultiplier: 1.5, taxRate: 0.2 };

const round2 = (x) => Math.sign(x) * Math.round(Math.abs(x) * 100 + 1e-9) / 100;

export function weekStart(isoDate) {
  const d = new Date(isoDate + 'T00:00:00Z');
  const shift = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - shift);
  return d.toISOString().slice(0, 10);
}

export function weeklyHours(days, from, to) {
  const weeks = new Map();
  for (const { date, hours } of days) {
    if (date < from || date > to) continue;
    const w = weekStart(date);
    weeks.set(w, (weeks.get(w) ?? 0) + hours);
  }
  return [...weeks.entries()].sort().map(([week, hours]) => ({ week, hours }));
}

export function calculatePayStub(hourlyRate, days, from, to, rules = RULES) {
  if (!(hourlyRate > 0)) throw new Error('Hourly rate must be greater than zero.');
  if (to < from) throw new Error('Period end must be on or after period start.');
  for (const d of days) {
    if (d.date >= from && d.date <= to && (d.hours < 0 || d.hours > 24)) {
      throw new Error(`Hours on ${d.date} must be between 0 and 24.`);
    }
  }
  let regularHours = 0;
  let overtimeHours = 0;
  for (const { hours } of weeklyHours(days, from, to)) {
    const regular = Math.min(hours, rules.weeklyOvertimeThreshold);
    regularHours += regular;
    overtimeHours += hours - regular;
  }
  const regularPay = round2(regularHours * hourlyRate);
  const overtimePay = round2(overtimeHours * hourlyRate * rules.overtimeMultiplier);
  const grossPay = round2(regularPay + overtimePay);
  const taxDeduction = round2(grossPay * rules.taxRate);
  return { periodStart: from, periodEnd: to, regularHours, overtimeHours, regularPay, overtimePay,
           grossPay, taxDeduction, netPay: round2(grossPay - taxDeduction) };
}
