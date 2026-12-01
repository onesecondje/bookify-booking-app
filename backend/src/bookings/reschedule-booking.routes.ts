import { Router } from 'express';
import { getBookingAvailability } from '../availability/availability.service.js';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { parseLocalDate } from '../validation/local-date.js';
import { parseUtcInstant } from '../validation/utc-instant.js';
import { isUuid } from '../validation/uuid.js';
import { findBusinessBookingForReschedule, moveBusinessBooking } from './bookings.repository.js';
import { requireBusinessAccess } from './business-booking-access.js';
import type { BusinessBookingAccess } from './types/business-booking-access.types.js';

export function createRescheduleBookingRouter(
  database: PrismaClient,
  access?: BusinessBookingAccess,
): Router {
  const router = Router();
  const path = '/businesses/:businessId/bookings/:bookingId/reschedule';
  router.all<{ businessId: string; bookingId: string }>(
    path,
    requireBusinessAccess(database, access),
    async (req, res, next) => {
      const write = req.method === 'PATCH';
      if (!write && req.method !== 'GET') {
        next();
        return;
      }
      const businessId = req.params.businessId.toLowerCase();
      const bookingId = req.params.bookingId;
      if (!isUuid(bookingId)) {
        res.status(400).json({
          error: {
            code: ApiErrorCode.InvalidBookingId,
            message: 'bookingId must be a valid UUID.',
          },
        });
        return;
      }
      const body: unknown = req.body;
      const fields =
        typeof body === 'object' && body !== null && !Array.isArray(body)
          ? (body as Record<string, unknown>)
          : {};
      const date = parseLocalDate(write ? fields.date : req.query.date);
      const startsAt = parseUtcInstant(fields.startsAt);
      const expectedStartsAt = parseUtcInstant(fields.expectedStartsAt);
      if (!date) {
        res.status(400).json({
          error: {
            code: ApiErrorCode.InvalidDate,
            message: 'date must be a valid YYYY-MM-DD date.',
          },
        });
        return;
      }
      if (write && (!startsAt || !expectedStartsAt)) {
        res.status(400).json({
          error: {
            code: ApiErrorCode.InvalidStartsAt,
            message: 'Provide the new and current start times as UTC timestamps.',
          },
        });
        return;
      }
      const booking = await findBusinessBookingForReschedule(
        database,
        businessId,
        bookingId.toLowerCase(),
      );
      if (!booking) {
        res
          .status(404)
          .json({ error: { code: ApiErrorCode.BookingNotFound, message: 'Booking not found.' } });
        return;
      }
      const stateConflict = {
        code: ApiErrorCode.BookingStateConflict,
        message: 'The booking changed or is no longer an upcoming confirmed booking.',
      };
      if (
        !booking.approvedAt ||
        booking.cancelledAt ||
        booking.startsAt.getTime() <= Date.now() ||
        (expectedStartsAt && Date.parse(expectedStartsAt) !== booking.startsAt.getTime())
      ) {
        res.status(409).json({ error: stateConflict });
        return;
      }

      const durationMinutes = (booking.endsAt.getTime() - booking.startsAt.getTime()) / 60_000;
      const result = await getBookingAvailability(
        database,
        businessId,
        booking.serviceId,
        booking.specialistId,
        date,
        {
          id: booking.id,
          durationMinutes,
        },
      );
      if (result.error) {
        res.status(404).json({ error: result.error });
        return;
      }
      const slots = result.availability.slots.filter(
        (slot) => Date.parse(slot.startsAt) !== booking.startsAt.getTime(),
      );
      if (!write) {
        res.json({ ...result.availability, slots });
        return;
      }
      const slot = slots.find((candidate) => candidate.startsAt === startsAt);
      if (!slot) {
        res.status(409).json({
          error: {
            code: ApiErrorCode.SlotUnavailable,
            message: 'The selected slot is no longer available.',
          },
        });
        return;
      }
      const conflict = await moveBusinessBooking(
        database,
        businessId,
        booking.id,
        booking.startsAt,
        slot,
      );
      if (conflict) {
        res.status(409).json({
          error:
            conflict === ApiErrorCode.BookingStateConflict
              ? stateConflict
              : { code: conflict, message: 'The selected slot is no longer available.' },
        });
        return;
      }
      res.status(204).end();
    },
  );
  return router;
}
