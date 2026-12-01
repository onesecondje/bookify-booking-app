import { Router } from 'express';
import { requireBusinessAccess } from '../bookings/business-booking-access.js';
import type { BusinessBookingAccess } from '../bookings/types/business-booking-access.types.js';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import { Prisma, type PrismaClient } from '../generated/prisma/client.js';
import { parseLocalDate, toDatabaseDate } from '../validation/local-date.js';
import { isUuid } from '../validation/uuid.js';
import {
  deleteScheduleOverride,
  findScheduleOverride,
  replaceScheduleOverride,
} from './schedule-overrides.repository.js';
import { parseWorkingHours } from './working-hours.schema.js';

export function createScheduleOverridesRouter(
  database: PrismaClient,
  access?: BusinessBookingAccess,
): Router {
  const router = Router();
  const path = '/businesses/:businessId/schedule/:specialistId/overrides/:date';

  for (const method of ['get', 'put', 'delete'] as const) {
    router[method]<{ businessId: string; specialistId: string; date: string }>(
      path,
      requireBusinessAccess(database, access),
      async (req, res) => {
        const { businessId, specialistId, date } = req.params;
        if (!isUuid(specialistId)) {
          res.status(400).json({
            error: {
              code: ApiErrorCode.InvalidSpecialistId,
              message: 'specialistId must be a valid UUID.',
            },
          });
          return;
        }
        const localDate = parseLocalDate(date);
        if (!localDate) {
          res.status(400).json({
            error: {
              code: ApiErrorCode.InvalidDate,
              message: 'date must be a valid YYYY-MM-DD date.',
            },
          });
          return;
        }
        const day = {
          businessId: businessId.toLowerCase(),
          specialistId: specialistId.toLowerCase(),
          date: toDatabaseDate(localDate),
        };
        let found: boolean;
        if (method === 'get') {
          const result = await findScheduleOverride(database, day);
          if (result) {
            res.json({ date, override: result.scheduleOverrides[0] ?? null });
            return;
          }
          found = false;
        } else if (method === 'delete') {
          found = await deleteScheduleOverride(database, day);
        } else {
          const periods = parseWorkingHours(req.body);
          if (!periods) {
            res.status(400).json({
              error: {
                code: ApiErrorCode.InvalidWorkingHours,
                message: 'Provide non-overlapping working hours.',
              },
            });
            return;
          }
          try {
            found = await replaceScheduleOverride(database, day, periods);
          } catch (error) {
            if (
              !(error instanceof Prisma.PrismaClientKnownRequestError) ||
              !['P2002', 'P2034', 'P2039'].includes(error.code)
            ) {
              throw error;
            }
            res.status(409).json({
              error: {
                code: ApiErrorCode.ScheduleConflict,
                message: 'The schedule changed. Refresh and try again.',
              },
            });
            return;
          }
        }
        if (!found) {
          res.status(404).json({
            error: { code: ApiErrorCode.SpecialistNotFound, message: 'Specialist not found.' },
          });
          return;
        }
        res.status(204).end();
      },
    );
  }
  return router;
}
