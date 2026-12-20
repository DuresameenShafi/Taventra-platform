// Prepares an uploaded image for the localStorage-backed demo: validates it and, for
// raster images, downsizes it in a canvas so logos and banners stay small.
// A real backend would upload the original file to object storage and store only a URL.
const MAX_SOURCE_BYTES = 5 * 1024 * 1024;
const MAX_SVG_BYTES = 100 * 1024;

const readAsDataURL = (file) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(r.result);
  r.onerror = () => reject(new Error('Could not read that file. Please try another image.'));
  r.readAsDataURL(file);
});

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error('That file is not a valid image.'));
  img.src = src;
});

// maxSide: longest edge in px. mime: 'image/png' keeps transparency (logos), 'image/jpeg' is smaller (banners).
export async function prepareImage(file, { maxSide = 512, mime = 'image/png', quality = 0.85 } = {}) {
  if (!file.type.startsWith('image/')) throw new Error('Choose an image file (PNG, JPG, WebP or SVG).');
  if (file.size > MAX_SOURCE_BYTES) throw new Error('Image must be under 5 MB.');
  const src = await readAsDataURL(file);
  if (file.type === 'image/svg+xml') {
    if (file.size > MAX_SVG_BYTES) throw new Error('SVG files must be under 100 KB.');
    return src;
  }
  const img = await loadImage(src);
  const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return src; // canvas unavailable: fall back to the original
  if (mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL(mime, quality);
}
