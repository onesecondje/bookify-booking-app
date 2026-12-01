import { createHash, randomBytes } from 'node:crypto';
import type { PrismaClient } from '../generated/prisma/client.js';

export const businessSummary = { id: true, name: true, timeZone: true } as const;
const sessionLifetime = 7 * 24 * 60 * 60 * 1000;

export function ownerTokenHash(authorization?: string) {
  const token = /^Bearer owner_([a-f0-9]{64})$/i.exec(authorization ?? '')?.[1];
  return token ? createHash('sha256').update(token).digest('hex') : undefined;
}

export function newOwnerSession() {
  const token = `owner_${randomBytes(32).toString('hex')}`;
  const tokenHash = createHash('sha256').update(token.slice('owner_'.length)).digest('hex');
  return { token, data: { tokenHash, expiresAt: new Date(Date.now() + sessionLifetime) } };
}

export async function findOwnerSession(database: PrismaClient, authorization?: string) {
  const tokenHash = ownerTokenHash(authorization);
  if (!tokenHash) {
    return null;
  }
  return database.ownerSession.findUnique({
    where: { tokenHash, expiresAt: { gt: new Date() } },
    select: { owner: { select: { id: true, business: { select: businessSummary } } } },
  });
}
