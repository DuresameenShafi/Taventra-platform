export const slugify = (text) =>
  text.toLowerCase().trim().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'business';

// Returns a slug not present in `taken`, adding -2, -3... if needed.
export function uniqueSlug(name, taken) {
  const base = slugify(name);
  let slug = base, n = 2;
  while (taken.includes(slug)) slug = `${base}-${n++}`;
  return slug;
}
