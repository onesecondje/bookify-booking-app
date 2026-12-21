import { Router } from 'express';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { isUuid } from '../validation/uuid.js';
import { parseBookingDetails } from './booking-request.schema.js';
import { findBusinessBookings, updateUpcomingBusinessBooking } from './bookings.repository.js';
import { createBooking } from './bookings.service.js';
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

  router.use('/businesses/:businessId/bookings', requireBusinessAccess(database, access));

  router.post('/businesses/:businessId/bookings', async (req, res) => {
    const parsed = parseBookingDetails(req.body);
    if (parsed.error) {
      res.status(400).json({ error: parsed.error });
      return;
    }

    const { serviceId, specialistId } = req.body as Record<string, unknown>;
    if (!isUuid(serviceId) || !isUuid(specialistId)) {
      const error = !isUuid(serviceId)
        ? { code: ApiErrorCode.InvalidServiceId, message: 'serviceId must be a valid UUID.' }
        : { code: ApiErrorCode.InvalidSpecialistId, message: 'specialistId must be a valid UUID.' };
      res.status(400).json({ error });
      return;
    }

    const result = await createBooking(
      database,
      {
        businessId: req.params.businessId.toLowerCase(),
        serviceId: serviceId.toLowerCase(),
        specialistId: specialistId.toLowerCase(),
        ...parsed.details,
        customerId: null,
      },
      new Date(),
    );
    if (result.status === 201) {
      res.status(201).json({ booking: result.booking });
      return;
    }
    res.status(result.status).json({ error: result.error });
  });

  router.get('/businesses/:businessId/bookings', async (req, res) => {
    const {
      bookingStatus = BusinessBookingFilter.All,
      bookingPeriod = BookingPeriod.Upcoming,
      cursor,
      specialistId,
    } = req.query;
    const filter = Object.values(BusinessBookingFilter).find((value) => value === bookingStatus);
    const period = Object.values(BookingPeriod).find((value) => value === bookingPeriod);
    if (
      !filter ||
      !period ||
      (specialistId !== undefined && !isUuid(specialistId)) ||
      (cursor !== undefined && !isUuid(cursor))
    ) {
      res.status(400).json({
        error: {
          code: ApiErrorCode.InvalidBookingQuery,
          message: 'Provide a valid booking status, period, specialist ID, and cursor.',
        },
      });
      return;
    }
    const page = await findBusinessBookings(
      database,
      req.params.businessId.toLowerCase(),
      new Date(),
      { filter, period, cursor: cursor?.toLowerCase(), specialistId: specialistId?.toLowerCase() },
    );
    if (!page) {
      res.status(404).json({
        error: { code: ApiErrorCode.BusinessNotFound, message: 'Business not found.' },
      });
      return;
    }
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
