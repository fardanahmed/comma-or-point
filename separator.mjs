/**
 * Which sign stands before the cents: the comma or the point?
 * 1.234 can't say. A whole column often can.
 * Returns ',' or '.', 'mixed' when the column has both kinds, 'unknown' when no amount tells.
 */
export function separator(column) {
  const found = new Set();
  for (const text of column) {
    const signs = text.match(/[.,]/g) ?? [];
    const last = signs.at(-1);
    const other = last === ',' ? '.' : ',';
    if (new Set(signs).size === 2) found.add(last); // 1.234,56
    else if (signs.length > 1) found.add(other); // 1.234.567: the point is for thousands
    else if (signs.length === 1 && !/(^|\D)[1-9]\d{0,2}[.,]\d{3}(\D|$)/.test(text)) found.add(last); // 422,96
  }
  if (found.size > 1) return 'mixed';
  return [...found][0] ?? 'unknown';
}

/**
 * Reads one amount once the sign is known. Null when the text doesn't fit, instead of a wrong number.
 * Without a sign ('mixed', 'unknown') it reads only what has no comma and no point.
 */
export function amount(text, sign) {
  if (sign !== ',' && sign !== '.') return /[.,]/.test(text) ? null : amount(text, '.');
  const thousands = sign === ',' ? '.' : ',';
  // Groups of three digits. India also writes groups of two before the last three: 1,23,456.78.
  const group = sign === '.' ? '\\d{2,3}' : '\\d{3}';
  const shape = new RegExp(`^\\d{1,3}(?:([${thousands}\\s'’])(?:${group}\\1)*\\d{3})?(?:[${sign}]\\d+)?$|^\\d+(?:[${sign}]\\d+)?$`);
  if (!shape.test(text)) return null;
  return Number(text.replace(new RegExp(`[${thousands}\\s'’]`, 'g'), '').replace(sign, '.'));
}
