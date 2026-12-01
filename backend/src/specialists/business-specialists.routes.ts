import { Router } from 'express';
import { requireBusinessAccess } from '../bookings/business-booking-access.js';
import type { BusinessBookingAccess } from '../bookings/types/business-booking-access.types.js';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { isUuid } from '../validation/uuid.js';
import { parseSpecialistName, parseSpecialistUpdate } from './specialist.schema.js';
import {
  createManagedBusinessSpecialist,
  findManagedBusinessSpecialists,
  updateManagedBusinessSpecialist,
} from './specialists.repository.js';

export function createBusinessSpecialistsRouter(
  database: PrismaClient,
  access?: BusinessBookingAccess,
): Router {
  const router = Router();
  const path = '/businesses/:businessId/manage/specialists';
  router.use(path, requireBusinessAccess(database, access));

  router.get(path, async (req, res) => {
    const specialists = await findManagedBusinessSpecialists(
      database,
      req.params.businessId.toLowerCase(),
    );
    if (!specialists) {
      res.status(404).json({
        error: { code: ApiErrorCode.BusinessNotFound, message: 'Business not found.' },
      });
      return;
    }
    res.json({ specialists });
  });

  router.post(path, async (req, res) => {
    const name = parseSpecialistName(req.body);
    if (!name) {
      res.status(400).json({
        error: {
          code: ApiErrorCode.InvalidSpecialistDetails,
          message: 'Provide a specialist name from 1 to 100 characters.',
        },
      });
      return;
    }
    const specialist = await createManagedBusinessSpecialist(
      database,
      req.params.businessId.toLowerCase(),
      name,
    );
    if (!specialist) {
      res.status(404).json({
        error: { code: ApiErrorCode.BusinessNotFound, message: 'Business not found.' },
      });
      return;
    }
    res.status(201).json({ specialist });
  });

  router.patch(`${path}/:specialistId`, async (req, res) => {
    const { businessId, specialistId } = req.params;
    if (!isUuid(specialistId)) {
      res.status(400).json({
        error: {
          code: ApiErrorCode.InvalidSpecialistId,
          message: 'specialistId must be a valid UUID.',
        },
      });
      return;
    }
    const update = parseSpecialistUpdate(req.body);
    if (!update) {
      res.status(400).json({
        error: {
          code: ApiErrorCode.InvalidSpecialistDetails,
          message: 'Provide either a name from 1 to 100 characters or isActive set to false.',
        },
      });
      return;
    }
    if (
      !(await updateManagedBusinessSpecialist(
        database,
        businessId.toLowerCase(),
        specialistId.toLowerCase(),
        update,
      ))
    ) {
      res.status(404).json({
        error: { code: ApiErrorCode.SpecialistNotFound, message: 'Specialist not found.' },
      });
      return;
    }
    res.status(204).end();
  });

  return router;
}
