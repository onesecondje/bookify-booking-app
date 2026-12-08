import { Router } from 'express';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { isUuid } from '../validation/uuid.js';
import { findPublicBusinessProfile, listPublicBusinesses } from './business-profile.repository.js';

export function createBusinessProfileRouter(database: PrismaClient): Router {
  const router = Router();
  router.get('/businesses', async (_req, res) => {
    const businesses = await listPublicBusinesses(database);
    res.json({ businesses });
  });

  router.get('/businesses/:businessId', async (req, res) => {
    const { businessId } = req.params;
    if (!isUuid(businessId)) {
      res.status(400).json({
        error: {
          code: ApiErrorCode.InvalidBusinessId,
          message: 'businessId must be a valid UUID.',
        },
      });
      return;
    }

    const business = await findPublicBusinessProfile(database, businessId);
    if (!business) {
      res.status(404).json({
        error: { code: ApiErrorCode.BusinessNotFound, message: 'Business not found.' },
      });
      return;
    }
    res.json({ business });
  });
  return router;
}
