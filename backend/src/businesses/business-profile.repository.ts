import type { PrismaClient } from '../generated/prisma/client.js';

export function findPublicBusinessProfile(database: PrismaClient, businessId: string) {
  return database.business.findUnique({
    where: { id: businessId },
    select: { name: true, publicPhone: true },
  });
}
