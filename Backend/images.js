import crypto from 'node:crypto';

const MAX_CHARS = 450 * 1024;

// Accepts an https URL (already uploaded) or a base64 image data URL within the size limit.
export const validImage = (v, max = MAX_CHARS) =>
  typeof v === 'string' && (v.startsWith('https://') || (v.startsWith('data:image/') && v.length <= max));

const configured = () =>
  process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET;

// base64 image -> Cloudinary URL. URLs and empty values pass through. Without Cloudinary keys, base64 is kept.
export async function storeImage(value) {
  if (typeof value !== 'string') return '';
  if (!value.startsWith('data:image/') || !configured()) return value;

  const timestamp = Math.floor(Date.now() / 1000);
  const folder = 'taventra';
  const signature = crypto.createHash('sha1')
    .update(`folder=${folder}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`).digest('hex');

  const form = new FormData();
  form.append('file', value);
  form.append('api_key', process.env.CLOUDINARY_API_KEY);
  form.append('timestamp', String(timestamp));
  form.append('folder', folder);
  form.append('signature', signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: 'POST', body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error?.message || 'Image upload failed.');
  return data.secure_url;
}