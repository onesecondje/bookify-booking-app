import { findCustomerSession } from '../customers/customer-sessions.js';
import { Router } from 'express';
import { availabilityIdErrors } from '../availability/constants/availability.constants.js';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { isUuid } from '../validation/uuid.js';
import { parseBookingDetails } from './booking-request.schema.js';
import { createBooking } from './bookings.service.js';
import { createPublicBookingRateLimit } from './public-booking-rate-limit.js';

export function createBookingsRouter(database: PrismaClient, clock?: () => number): Router {
  const router = Router();
  const consumeAttempt = createPublicBookingRateLimit(clock);

  router.post(
    '/businesses/:businessId/services/:serviceId/specialists/:specialistId/bookings',
    async (req, res) => {
      const { businessId, serviceId, specialistId } = req.params;
      for (const [name, code] of availabilityIdErrors) {
        if (!isUuid(req.params[name])) {
          res.status(400).json({ error: { code, message: `${name} must be a valid UUID.` } });
          return;
        }
      }

      const parsed = parseBookingDetails(req.body);
      if (parsed.error) {
        res.status(400).json({ error: parsed.error });
        return;
      }

      const retryAfter = consumeAttempt(businessId, parsed.details.customerPhone);
      if (retryAfter !== null) {
        res
          .set('Retry-After', String(retryAfter))
          .set('Cache-Control', 'no-store')
          .status(429)
          .json({
            error: {
              code: ApiErrorCode.BookingRateLimited,
              message: 'Too many booking requests. Try again later.',
            },
          });
        return;
      }

      const authorization = req.get('Authorization');
      let customerId: string | null = null;
      if (authorization !== undefined) {
        const session = await findCustomerSession(database, authorization);
        if (!session) {
          res.status(401).json({
            error: {
              code: ApiErrorCode.Unauthorized,
              message: 'A valid customer session is required.',
            },
          });
          return;
        }
        customerId = session.customer.id;
      }

      const result = await createBooking(database, {
        businessId,
        serviceId,
        specialistId,
        ...parsed.details,
        customerId,
      });
      if (result.status === 201) {
        res.status(result.status).json({ booking: result.booking });
        return;
      }
      res.status(result.status).json({ error: result.error });
    },
  );
  return router;
}
