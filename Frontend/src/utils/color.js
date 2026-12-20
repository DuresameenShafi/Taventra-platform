// Picks white or dark text for a given brand hex so contrast stays readable.
export function readableOn(hex) {
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex || '')) return '#ffffff';
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum > 0.6 ? '#17201c' : '#ffffff';
}
