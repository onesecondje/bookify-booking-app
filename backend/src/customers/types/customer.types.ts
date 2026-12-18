import type { Prisma } from '../../generated/prisma/client.js';

export type SessionData = Pick<Prisma.CustomerSessionCreateInput, 'tokenHash' | 'expiresAt'>;

export interface CustomerRegistration {
  email: string;
  password: string;
  name: string;
  phone: string;
}
