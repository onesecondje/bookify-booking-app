import { hashPassword, verifyPassword } from '../auth/credentials.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { newCustomerSession } from './customer-sessions.js';
import { createCustomer, findCustomerLogin, saveCustomerSession } from './customers.repository.js';

import type { CustomerRegistration } from './types/customer.types.js';

export async function registerCustomer(database: PrismaClient, input: CustomerRegistration) {
  const { email, password, name, phone } = input;
  const passwordHash = await hashPassword(password);
  const session = newCustomerSession();
  const created = await createCustomer(
    database,
    { email, passwordHash, name, phone },
    session.data,
  );
  return created ? { token: session.token, expiresAt: session.data.expiresAt } : null;
}

export async function loginCustomer(database: PrismaClient, email: string, password: string) {
  const customer = await findCustomerLogin(database, email);
  const valid = await verifyPassword(password, customer?.passwordHash);
  if (!customer || !valid) {
    return null;
  }
  const session = newCustomerSession();
  await saveCustomerSession(database, customer.id, session.data);
  return { token: session.token, expiresAt: session.data.expiresAt };
}
