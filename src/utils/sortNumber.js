/**
 * Numeric value for column sorting. Strips display suffixes (L, %, ₹, commas)
 * but preserves sign from leading minus or parentheses.
 */
export function sortNumber(val) {
  if (val == null || val === '' || val === '—') return null;
  const raw = String(val).trim();
  const negative = raw.startsWith('-') || (raw.startsWith('(') && raw.endsWith(')'));
  const body = raw.replace(/[₹,\s%()]/g, '').replace(/[Ll]/g, '');
  const n = parseFloat(body);
  if (!Number.isFinite(n)) return null;
  const magnitude = Math.abs(n);
  return negative ? -magnitude : magnitude;
}

export function nextSortState(prev, column) {
  if (!column?.key) return prev ?? null;
  if (prev?.key !== column.key) return { dir: 'asc', ...column };
  if (prev.dir === 'asc') return { ...prev, ...column, dir: 'desc' };
  return null;
}