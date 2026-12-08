/** "098450 12345" / "+91 98450 12345" for display. */
export function displayPhone(p: string): string {
  const d = p.replace(/\D/g, '');
  if (p.startsWith('+91') && d.length === 12) return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
  if (d.length === 10) return `${d.slice(0, 5)} ${d.slice(5)}`;
  if (d.length === 11) return `${d.slice(0, 4)} ${d.slice(4)}`;
  return p;
}
