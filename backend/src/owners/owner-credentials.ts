import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const scryptOptions = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

function deriveKey(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, 64, scryptOptions, (error, key) => {
      if (error) {
        reject(error);
      } else {
        resolve(key);
      }
    });
  });
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const key = await deriveKey(password, salt);
  return `${salt}:${key.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash?: string) {
  // Spend the same derivation effort whether or not the account exists.
  const [salt, key] = storedHash?.split(':') ?? [];
  const derived = await deriveKey(password, salt ?? '0'.repeat(32));
  const expected = Buffer.from(key ?? '0'.repeat(128), 'hex');
  return (
    expected.length === derived.length && timingSafeEqual(derived, expected) && key !== undefined
  );
}

export function parseOwnerCredentials(body: unknown) {
  if (!body || typeof body !== 'object' || !('email' in body) || !('password' in body)) {
    return null;
  }
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const { password } = body;
  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    typeof password !== 'string' ||
    password.length < 12 ||
    password.length > 128
  ) {
    return null;
  }
  return { email, password };
}
