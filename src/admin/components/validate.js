// Client-side checks that mirror the database constraints, so mistakes show up
// next to the field instead of as a server error. The database still checks everything.
export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const HTTP_URL = /^https?:\/\/[^\s<>"]+$/i;
export const HEX = /^#[0-9a-f]{6}$/i;
export const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

export const slugify = (text) =>
  String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

// fields: [{ name, label, required, maxLength, type: 'slug' | 'url' | 'email' | 'color' | 'level' | 'media' }]
export function validate(values, fields) {
  const errors = {};
  fields.forEach((f) => {
    const raw = values[f.name];
    const v = typeof raw === 'string' ? raw.trim() : raw;
    const empty = v === '' || v === null || v === undefined;
    if (f.required && empty) errors[f.name] = `${f.label} is required.`;
    if (empty) return;
    if (f.maxLength && typeof v === 'string' && v.length > f.maxLength) errors[f.name] = `Keep it under ${f.maxLength} characters.`;
    if (f.type === 'slug' && !SLUG.test(v)) errors[f.name] = 'Lowercase letters, numbers and single dashes only (e.g. my-project).';
    if (f.type === 'url' && !HTTP_URL.test(v)) errors[f.name] = 'Use a full link starting with https://';
    if (f.type === 'media' && !HTTP_URL.test(v) && !/^\/[^\s<>"]*$/.test(v)) errors[f.name] = 'Use https://… or a site path like /images/x.jpg';
    if (f.type === 'email' && !EMAIL.test(v)) errors[f.name] = 'That doesn’t look like an email address.';
    if (f.type === 'color' && !HEX.test(v)) errors[f.name] = 'Use a colour like #a3121c.';
    if (f.type === 'level' && !(Number(v) >= 1 && Number(v) <= 5)) errors[f.name] = 'Pick 1–5.';
  });
  return errors;
}
