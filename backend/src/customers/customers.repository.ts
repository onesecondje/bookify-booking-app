import { Prisma, type PrismaClient } from '../generated/prisma/client.js';
import type { SessionData } from './types/customer.types.js';

export async function createCustomer(
  database: PrismaClient,
  account: Pick<Prisma.CustomerAccountCreateInput, 'email' | 'name' | 'phone' | 'passwordHash'>,
  session: SessionData,
) {
  try {
    await database.customerAccount.create({
      data: { ...account, sessions: { create: session } },
      select: { id: true },
    });
    return true;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      return false;
    }
    throw error;
  }
}

export function findCustomerLogin(database: PrismaClient, email: string) {
  return database.customerAccount.findUnique({
    where: { email },
    select: { id: true, passwordHash: true },
  });
}

export function saveCustomerSession(
  database: PrismaClient,
  customerId: string,
  session: SessionData,
) {
  return database.$transaction([
    database.customerSession.deleteMany({ where: { customerId, expiresAt: { lte: new Date() } } }),
    database.customerSession.create({ data: { ...session, customerId }, select: { id: true } }),
  ]);
}
