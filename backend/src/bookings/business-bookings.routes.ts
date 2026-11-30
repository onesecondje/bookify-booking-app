import { Router } from 'express';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { isUuid } from '../validation/uuid.js';
import { findBusinessBookings, updateUpcomingBusinessBooking } from './bookings.repository.js';
import { requireBusinessAccess } from './business-booking-access.js';
import { BookingPeriod } from './enums/booking-period.enum.js';
import { BusinessBookingAction } from './enums/business-booking-action.enum.js';
import { BusinessBookingFilter } from './enums/business-booking-filter.enum.js';
import type { BusinessBookingAccess } from './types/business-booking-access.types.js';

export function createBusinessBookingsRouter(
  database: PrismaClient,
  access?: BusinessBookingAccess,
): Router {
  const router = Router();

  router.use('/businesses/:businessId/bookings', requireBusinessAccess(access));

  router.get('/businesses/:businessId/bookings', async (req, res) => {
    const {
      bookingStatus = BusinessBookingFilter.All,
      bookingPeriod = BookingPeriod.Upcoming,
      cursor,
    } = req.query;
    const filter = Object.values(BusinessBookingFilter).find((value) => value === bookingStatus);
    if (
      !filter ||
      (bookingPeriod !== BookingPeriod.Upcoming && bookingPeriod !== BookingPeriod.History) ||
      (cursor !== undefined && !isUuid(cursor))
    ) {
      res.status(400).json({
        error: {
          code: ApiErrorCode.InvalidBookingQuery,
          message: 'Provide a valid booking status, period, and cursor.',
        },
      });
      return;
    }
    const page = await findBusinessBookings(
      database,
      req.params.businessId.toLowerCase(),
      new Date(),
      filter,
      bookingPeriod,
      cursor?.toLowerCase(),
    );
    res.status(200).json(page);
  });

  for (const action of Object.values(BusinessBookingAction)) {
    router.patch<{ businessId: string; bookingId: string }>(
      `/businesses/:businessId/bookings/:bookingId/${action}`,
      async (req, res) => {
        const { businessId, bookingId } = req.params;
        if (!isUuid(bookingId)) {
          res.status(400).json({
            error: {
              code: ApiErrorCode.InvalidBookingId,
              message: 'bookingId must be a valid UUID.',
            },
          });
          return;
        }
        const error = await updateUpcomingBusinessBooking(
          database,
          businessId.toLowerCase(),
          bookingId.toLowerCase(),
          action,
          new Date(),
        );
        if (error === ApiErrorCode.BookingNotFound) {
          res.status(404).json({
            error: { code: error, message: 'Upcoming booking not found.' },
          });
          return;
        }
        if (error === ApiErrorCode.BookingStateConflict) {
          res.status(409).json({
            error: {
              code: error,
              message: 'This action is unavailable for the current booking status.',
            },
          });
          return;
        }
        res.status(204).end();
      },
    );
  }
  return router;
}
