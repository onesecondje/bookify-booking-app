import { Router, type Request, type Response } from 'express';
import { findCustomerSession } from '../customers/customer-sessions.js';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { isUuid } from '../validation/uuid.js';
import { findCustomerBooking, findCustomerBookings } from './customer-bookings.repository.js';
import { BookingPeriod } from './enums/booking-period.enum.js';

export function createCustomerBookingsRouter(database: PrismaClient): Router {
  const router = Router();

  async function requireCustomerId(req: Request, res: Response) {
    const session = await findCustomerSession(database, req.get('Authorization'));
    if (!session) {
      res.status(401).json({
        error: { code: ApiErrorCode.Unauthorized, message: 'Sign in to continue.' },
      });
      return;
    }
    return session.customer.id;
  }

  router.get('/', async (req, res) => {
    const customerId = await requireCustomerId(req, res);
    if (!customerId) {
      return;
    }
    const { bookingPeriod = BookingPeriod.Upcoming, cursor } = req.query;
    if (
      (bookingPeriod !== BookingPeriod.Upcoming && bookingPeriod !== BookingPeriod.History) ||
      (cursor !== undefined && !isUuid(cursor))
    ) {
      res.status(400).json({
        error: {
          code: ApiErrorCode.InvalidBookingQuery,
          message: 'Provide a valid booking period and cursor.',
        },
      });
      return;
    }

    const asOf = new Date();
    const page = await findCustomerBookings(
      database,
      customerId,
      asOf,
      bookingPeriod,
      cursor?.toLowerCase(),
    );
    res.json({ asOf, ...page });
  });

  router.get('/:bookingId', async (req, res) => {
    const customerId = await requireCustomerId(req, res);
    if (!customerId) {
      return;
    }
    const { bookingId } = req.params;
    if (!isUuid(bookingId)) {
      res.status(400).json({
        error: { code: ApiErrorCode.InvalidBookingId, message: 'bookingId must be a valid UUID.' },
      });
      return;
    }
    const booking = await findCustomerBooking(database, customerId, bookingId);
    if (!booking) {
      res.status(404).json({
        error: { code: ApiErrorCode.BookingNotFound, message: 'Booking not found.' },
      });
      return;
    }
    res.json({ asOf: new Date(), booking });
  });

  return router;
}
