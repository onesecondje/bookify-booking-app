import type { SpecialistUpdate } from './types/specialist-update.types.js';

const specialistNameMaxLength = 100;

export function parseSpecialistName(body: unknown): string | null {
  if (typeof body !== 'object' || body === null || !('name' in body)) {
    return null;
  }
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  return name.length > 0 && name.length <= specialistNameMaxLength && !/\p{Cc}/u.test(name)
    ? name
    : null;
}

export function parseSpecialistUpdate(body: unknown): SpecialistUpdate | null {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return null;
  }
  if ('isActive' in body) {
    return body.isActive === false && !('name' in body) ? { isActive: false } : null;
  }
  const name = parseSpecialistName(body);
  return name ? { name } : null;
}
