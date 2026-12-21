import { Router } from 'express';
import { createCustomerBookingsRouter } from '../bookings/customer-bookings.routes.js';
import { createAuthLimiter } from '../auth/auth-limiter.js';
import { parseCredentials } from '../auth/credentials.js';
import { parseCustomerName, parseCustomerPhone } from '../bookings/booking-contact.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { findCustomerSession, revokeCustomerSession } from './customer-sessions.js';
import { loginCustomer, registerCustomer } from './customers.service.js';

export function createCustomerRouter(database: PrismaClient): Router {
  const router = Router();
  const limit = createAuthLimiter();

  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  router.post('/register', async (req, res) => {
    const credentials = parseCredentials(req.body);
    const name = parseCustomerName(req.body?.name);
    const phone = parseCustomerPhone(req.body?.phone);
    if (!credentials || !name || !phone) {
      res
        .status(400)
        .json({
          error: 'Enter a valid name, phone, email and a password of 12 to 128 characters.',
        });
      return;
    }
    await limit(credentials.email, res, async () => {
      const session = await registerCustomer(database, { ...credentials, name, phone });
      if (!session) {
        res.status(409).json({ error: 'An account already uses this email.' });
        return;
      }
      res.status(201).json(session);
    });
  });

  router.post('/login', async (req, res) => {
    const credentials = parseCredentials(req.body);
    if (!credentials) {
      res
        .status(400)
        .json({ error: 'Enter a valid email and a password of 12 to 128 characters.' });
      return;
    }
    await limit(credentials.email, res, async () => {
      const session = await loginCustomer(database, credentials.email, credentials.password);
      if (!session) {
        res.status(401).json({ error: 'Email or password is incorrect.' });
        return;
      }
      res.json(session);
    });
  });

  router.get('/session', async (req, res) => {
    const session = await findCustomerSession(database, req.get('Authorization'));
    if (!session) {
      res.status(401).json({ error: 'Sign in to continue.' });
      return;
    }
    res.json(session);
  });

  router.delete('/session', async (req, res) => {
    await revokeCustomerSession(database, req.get('Authorization'));
    res.sendStatus(204);
  });
  router.use('/bookings', createCustomerBookingsRouter(database));
  return router;
}
