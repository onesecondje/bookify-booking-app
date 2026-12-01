import 'server-only';

export function getApiOrigin() {
  const apiOrigin = new URL(process.env.BACKEND_API_URL ?? 'http://127.0.0.1:4000');
  if (!['http:', 'https:'].includes(apiOrigin.protocol)) {
    throw new Error('Invalid API configuration.');
  }

  return apiOrigin;
}
