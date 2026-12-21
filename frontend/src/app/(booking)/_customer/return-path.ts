import { isUuid } from '@/shared/validation/uuid';

export function returnPath(value: unknown) {
  if (value === '/') {
    return '/';
  }
  if (typeof value !== 'string' || value.length > 2048) {
    return '/account';
  }
  const [path, query] = value.split('?');
  const id = path.slice('/book/'.length);
  if (!path.startsWith('/book/') || !isUuid(id)) {
    return '/account';
  }
  const source = new URLSearchParams(query);
  const selection = new URLSearchParams();
  for (const key of ['serviceId', 'specialistId', 'month', 'date', 'startsAt']) {
    const item = source.get(key);
    if (item) {
      selection.set(key, item);
    }
  }
  return selection.size ? `${path}?${selection}` : path;
}
