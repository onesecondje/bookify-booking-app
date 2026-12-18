import { createHash, randomBytes } from 'node:crypto';
import type { PrismaClient } from '../generated/prisma/client.js';

const sessionLifetime = 7 * 24 * 60 * 60 * 1000;

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function newCustomerSession() {
  const token = `customer_${randomBytes(32).toString('hex')}`;
  const expiresAt = new Date(Date.now() + sessionLifetime);
  return { token, data: { tokenHash: hashToken(token), expiresAt } };
}

function readTokenHash(authorization?: string) {
  const token = /^Bearer (customer_[a-f0-9]{64})$/i.exec(authorization ?? '')?.[1];
  return token ? hashToken(token) : undefined;
}

export async function findCustomerSession(database: PrismaClient, authorization?: string) {
  const tokenHash = readTokenHash(authorization);
  if (!tokenHash) {
    return null;
  }
  return database.customerSession.findUnique({
    where: { tokenHash, expiresAt: { gt: new Date() } },
    select: { customer: { select: { id: true, name: true, email: true, phone: true } } },
  });
}

export async function revokeCustomerSession(database: PrismaClient, authorization?: string) {
  const tokenHash = readTokenHash(authorization);
  if (tokenHash) {
    await database.customerSession.deleteMany({ where: { tokenHash } });
  }
}
