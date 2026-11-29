// Made-up demo data (no real people).
export const employees = [
  { id: '1', name: 'Ava Martin', department: 'Engineering', rate: 31.5 },
  { id: '2', name: 'Noah Singh', department: 'Engineering', rate: 28.0 },
  { id: '3', name: 'Mia Chen', department: 'Customer Support', rate: 22.75 },
  { id: '4', name: 'Liam Roy', department: 'Data', rate: 29.25 },
  { id: '5', name: 'Zoe Patel', department: 'Customer Support', rate: 21.0 },
];

const start = '2026-01-05'; // a Monday
const addDays = (iso, n) => { const d = new Date(iso + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const pattern = {
  '1': [8, 8, 8, 8, 8, 0, 0, 10, 10, 10, 10, 6, 0, 0],
  '2': [9, 9, 9, 9, 9, 4, 0, 8, 8, 8, 8, 8, 0, 0],
  '3': [7.5, 7.5, 7.5, 7.5, 7.5, 0, 0, 7.5, 7.5, 7.5, 7.5, 7.5, 0, 0],
  '4': [0, 0, 0, 0, 12, 12, 12, 12, 12, 0, 0, 8, 8, 8],
  '5': [6, 6, 6, 6, 6, 0, 0, 6, 6, 6, 6, 6, 0, 0],
};
export const timesheets = Object.fromEntries(Object.entries(pattern).map(([id, hours]) =>
  [id, hours.map((h, i) => ({ date: addDays(start, i), hours: h })).filter((d) => d.hours > 0)]));
export const period = { from: start, to: addDays(start, 13) };
