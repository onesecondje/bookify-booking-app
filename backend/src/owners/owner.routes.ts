import { Router, type RequestHandler } from 'express';
import { Prisma, type PrismaClient } from '../generated/prisma/client.js';
import { isTimeZone } from '../validation/time-zone.js';
import { hashPassword, parseCredentials, verifyPassword } from '../auth/credentials.js';
import { createAuthLimiter } from '../auth/auth-limiter.js';
import {
  businessSummary,
  findOwnerSession,
  newOwnerSession,
  ownerTokenHash,
} from './owner-sessions.js';

export function createOwnerRouter(database: PrismaClient): Router {
  const router = Router();
  const limit = createAuthLimiter();

  router.use('/owners', (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });

  const authenticate =
    (registering: boolean): RequestHandler =>
    async (req, res) => {
      const credentials = parseCredentials(req.body);
      if (!credentials) {
        res
          .status(400)
          .json({ error: 'Enter a valid email and a password of 12 to 128 characters.' });
        return;
      }

      const { email, password } = credentials;
      await limit(email, res, async () => {
        const session = newOwnerSession();
        try {
          if (registering) {
            await database.ownerAccount.create({
              data: {
                email,
                passwordHash: await hashPassword(password),
                sessions: { create: session.data },
              },
              select: { id: true },
            });
            res.status(201).json({ token: session.token, expiresAt: session.data.expiresAt });
            return;
          }

          const owner = await database.ownerAccount.findUnique({ where: { email } });
          const validPassword = await verifyPassword(password, owner?.passwordHash);
          if (!owner || !validPassword) {
            res.status(401).json({ error: 'Email or password is incorrect.' });
            return;
          }
          await database.$transaction([
            database.ownerSession.deleteMany({
              where: { ownerId: owner.id, expiresAt: { lte: new Date() } },
            }),
            database.ownerSession.create({ data: { ...session.data, ownerId: owner.id } }),
          ]);
          res.json({ token: session.token, expiresAt: session.data.expiresAt });
        } catch (error) {
          if (
            error instanceof Prisma.PrismaClientKnownRequestError &&
            error.code === 'P2002' &&
            registering
          ) {
            res.status(409).json({ error: 'An account already uses this email.' });
            return;
          }
          throw error;
        }
      });
    };
  router.post('/owners/register', authenticate(true));
  router.post('/owners/login', authenticate(false));

  router.get('/owners/session', async (req, res) => {
    const session = await findOwnerSession(database, req.get('Authorization'));
    if (!session) {
      res.status(401).json({ error: 'Sign in to continue.' });
      return;
    }
    res.json({ business: session.owner.business });
  });

  router.delete('/owners/session', async (req, res) => {
    const tokenHash = ownerTokenHash(req.get('Authorization'));
    if (tokenHash) {
      await database.ownerSession.deleteMany({ where: { tokenHash } });
    }
    res.sendStatus(204);
  });

  router.post('/owners/business', async (req, res) => {
    const session = await findOwnerSession(database, req.get('Authorization'));
    if (!session) {
      res.status(401).json({ error: 'Sign in to continue.' });
      return;
    }
    const { name: rawName, timeZone } = req.body ?? {};
    const name = typeof rawName === 'string' ? rawName.trim() : '';
    if (!name || name.length > 100 || !isTimeZone(timeZone)) {
      res.status(400).json({ error: 'Enter a business name and a valid time zone.' });
      return;
    }
    try {
      const business = await database.business.create({
        data: { name, timeZone, ownerId: session.owner.id },
        select: businessSummary,
      });
      res.status(201).json({ business });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        res.status(409).json({ error: 'Your account already has a business.' });
        return;
      }
      throw error;
    }
  });
  return router;
}
