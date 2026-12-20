// Each validator takes a value (and all values) and returns an error string or null.
export const required = (msg = 'This field is required.') => (v) => (String(v ?? '').trim() ? null : msg);
export const minLength = (n, msg) => (v) => (String(v ?? '').trim().length >= n ? null : msg || `Use at least ${n} characters.`);
export const email = (msg = 'Enter a valid email address, like name@example.com.') => (v) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v ?? '').trim()) ? null : msg;
export const phone = (msg = 'Enter a valid phone number, like +92 300 1234567.') => (v) =>
  /^\+?[\d\s-]{7,16}$/.test(String(v ?? '').trim()) ? null : msg;
export const matches = (field, msg = 'Values do not match.') => (v, all) => (v === all[field] ? null : msg);
export const optional = (validator) => (v, all) => (String(v ?? '').trim() ? validator(v, all) : null);

export function validateAll(values, rules) {
  const errors = {};
  for (const [name, list] of Object.entries(rules)) {
    for (const check of list) {
      const msg = check(values[name], values);
      if (msg) { errors[name] = msg; break; }
    }
  }
  return errors;
}
export const positiveNumber = (msg = 'Enter an amount greater than 0.') => (v) => (Number(v) > 0 ? null : msg);
export const wholeNumber = (msg = 'Enter a whole number, 0 or more.') => (v) => (/^\d+$/.test(String(v ?? '').trim()) ? null : msg);
