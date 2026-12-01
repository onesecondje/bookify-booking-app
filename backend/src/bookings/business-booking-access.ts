import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { findOwnerSession } from '../owners/owner-sessions.js';
import { isUuid } from '../validation/uuid.js';
import type { BusinessBookingAccess } from './types/business-booking-access.types.js';

export function parseBusinessBookingAccess(
  businessId: string | undefined,
  token: string | undefined,
): BusinessBookingAccess | undefined {
  if (!businessId && !token) {
    return undefined;
  }
  if (!isUuid(businessId) || !token || !/^[A-Za-z0-9_-]{32,128}$/.test(token)) {
    throw new Error('Invalid business bookings access configuration.');
  }
  return { businessId: businessId.toLowerCase(), token };
}

export function matchesBusinessToken(header: string | undefined, token: string): boolean {
  const supplied = /^Bearer ([A-Za-z0-9_-]{32,128})$/i.exec(header ?? '')?.[1];
  if (!supplied) {
    return false;
  }
  const digest = (value: string) => createHash('sha256').update(value).digest();
  return timingSafeEqual(digest(supplied), digest(token));
}

export function requireBusinessAccess(
  database: PrismaClient,
  access?: BusinessBookingAccess,
): RequestHandler<{ businessId: string }> {
  return async (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    const authorization = req.get('Authorization');
    const session = await findOwnerSession(database, authorization);
    const legacy = access && matchesBusinessToken(authorization, access.token) ? access : undefined;
    if (!session && !legacy) {
      res
        .set('WWW-Authenticate', 'Bearer')
        .status(401)
        .json({
          error: { code: ApiErrorCode.Unauthorized, message: 'Business credentials are required.' },
        });
      return;
    }
    const businessId = session ? session.owner.business?.id : legacy?.businessId;
    if (req.params.businessId.toLowerCase() !== businessId) {
      res.status(403).json({
        error: { code: ApiErrorCode.Forbidden, message: 'Access to this business is forbidden.' },
      });
      return;
    }
    next();
  };
}
