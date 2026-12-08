import type { PrismaClient } from '../generated/prisma/client.js';

export function listPublicBusinesses(database: PrismaClient) {
  return database.business.findMany({
    select: { id: true, name: true },
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
  });
}

export function findPublicBusinessProfile(database: PrismaClient, businessId: string) {
  return database.business.findUnique({
    where: { id: businessId },
    select: { name: true, publicPhone: true },
  });
}
