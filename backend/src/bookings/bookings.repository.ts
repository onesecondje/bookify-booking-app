import { Temporal } from '@js-temporal/polyfill';
import type { ScheduleSlot } from '../availability/types/schedule-slots.types.js';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import { Prisma, type PrismaClient } from '../generated/prisma/client.js';
import { BusinessBookingAction } from './enums/business-booking-action.enum.js';
import { BookingPeriod } from './enums/booking-period.enum.js';
import { BusinessBookingFilter } from './enums/business-booking-filter.enum.js';
import type {
  BookingContact,
  BookingSelection,
  BusinessBookingQuery,
  CreatedBooking,
} from './types/booking.types.js';

export async function updateUpcomingBusinessBooking(
  database: PrismaClient,
  businessId: string,
  bookingId: string,
  action: BusinessBookingAction,
  now: Date,
) {
  const booking = { id: bookingId, businessId, startsAt: { gt: now } };
  const isCancellation = action === BusinessBookingAction.Cancel;
  // Match the expected state and change it in one statement.
  const { count } = await database.booking.updateMany({
    where: {
      ...booking,
      approvedAt: isCancellation ? { not: null } : null,
      cancelledAt: null,
    },
    data: action === BusinessBookingAction.Approve ? { approvedAt: now } : { cancelledAt: now },
  });
  if (count > 0) {
    return null;
  }

  const current = await database.booking.findFirst({
    where: booking,
    select: { approvedAt: true, cancelledAt: true },
  });
  if (!current) {
    return ApiErrorCode.BookingNotFound;
  }
  if (isCancellation && current.approvedAt && current.cancelledAt) {
    return null;
  }
  return ApiErrorCode.BookingStateConflict;
}

export async function findBusinessBookings(
  database: PrismaClient,
  businessId: string,
  now: Date,
  { filter, period, cursor, specialistId }: BusinessBookingQuery,
) {
  const business = await database.business.findUnique({
    where: { id: businessId },
    select: { timeZone: true },
  });
  if (!business) {
    return null;
  }
  const { timeZone } = business;
  const metadata = { timeZone, asOf: now };
  const pageSize = 50;
  const history = period === BookingPeriod.History;
  const today = period === BookingPeriod.Today;
  let startsAt: Prisma.DateTimeFilter = history ? { lte: now } : { gt: now };
  const scope = { businessId, ...(specialistId && { specialistId }) };
  if (today) {
    const localNow = Temporal.Instant.fromEpochMilliseconds(now.getTime()).toZonedDateTimeISO(
      timeZone,
    );
    const tomorrow = localNow.toPlainDate().add({ days: 1 }).toZonedDateTime(timeZone);
    startsAt = {
      gte: new Date(localNow.startOfDay().epochMilliseconds),
      lt: new Date(tomorrow.epochMilliseconds),
    };
  }
  const direction = history ? 'desc' : 'asc';
  if (cursor) {
    const anchor = await database.booking.findFirst({
      where: { ...scope, id: cursor, ...(today && { startsAt }) },
      select: { startsAt: true },
    });
    if (!anchor) {
      return { ...metadata, bookings: [], nextCursor: null };
    }
    // Let the index seek to the anchor's start time even for a deep page.
    if (history) {
      // Prisma's Date rounds down to milliseconds. The cursor applies the exact upper bound.
      startsAt.lt = new Date(anchor.startsAt.getTime() + 1);
    } else {
      startsAt.gte = anchor.startsAt;
    }
  }

  const rows = await database.booking.findMany({
    where: {
      ...scope,
      startsAt,
      ...(filter === BusinessBookingFilter.Pending && {
        approvedAt: null,
        cancelledAt: null,
      }),
      ...(filter === BusinessBookingFilter.Confirmed && {
        approvedAt: { not: null },
        cancelledAt: null,
      }),
      ...(filter === BusinessBookingFilter.Rejected && {
        approvedAt: null,
        cancelledAt: { not: null },
      }),
    },
    orderBy: [{ startsAt: direction }, { id: direction }],
    ...(cursor && { cursor: { id: cursor } }),
    take: cursor ? pageSize + 2 : pageSize + 1,
    select: {
      id: true,
      startsAt: true,
      endsAt: true,
      approvedAt: true,
      cancelledAt: true,
      customerName: true,
      customerPhone: true,
      service: { select: { id: true, name: true } },
      specialist: { select: { id: true, name: true } },
    },
  });
  // Prisma includes the anchor if it still matches. A booking may change status between pages.
  const remaining = rows[0]?.id === cursor ? rows.slice(1) : rows;
  const bookings = remaining.slice(0, pageSize);
  return {
    ...metadata,
    bookings,
    nextCursor: remaining.length > pageSize ? (bookings.at(-1)?.id ?? null) : null,
  };
}

export async function insertBooking(
  database: PrismaClient,
  {
    businessId,
    serviceId,
    specialistId,
    customerName,
    customerPhone,
  }: BookingSelection & BookingContact,
  { startsAt, endsAt }: ScheduleSlot,
  approvedAt: Date | null,
): Promise<CreatedBooking | undefined> {
  try {
    return await database.booking.create({
      data: {
        businessId,
        serviceId,
        specialistId,
        startsAt: new Date(startsAt),
        endsAt: new Date(endsAt),
        customerName,
        customerPhone,
        approvedAt,
      },
      select: {
        id: true,
        businessId: true,
        serviceId: true,
        specialistId: true,
        startsAt: true,
        endsAt: true,
      },
    });
  } catch (error) {
    if (isBookingOverlap(error)) {
      return undefined;
    }
    throw error;
  }
}

export function findBusinessBookingForReschedule(
  database: PrismaClient,
  businessId: string,
  id: string,
) {
  return database.booking.findFirst({
    where: { businessId, id },
    select: {
      id: true,
      serviceId: true,
      specialistId: true,
      startsAt: true,
      endsAt: true,
      approvedAt: true,
      cancelledAt: true,
    },
  });
}

export async function moveBusinessBooking(
  database: PrismaClient,
  businessId: string,
  bookingId: string,
  expectedStart: Date,
  slot: ScheduleSlot,
) {
  try {
    const now = new Date();
    const newStart = new Date(slot.startsAt);
    if (newStart <= now) {
      return ApiErrorCode.SlotUnavailable;
    }
    const { count } = await database.booking.updateMany({
      where: {
        businessId,
        id: bookingId,
        approvedAt: { not: null },
        cancelledAt: null,
        startsAt: { equals: expectedStart, gt: now },
      },
      data: { startsAt: newStart, endsAt: new Date(slot.endsAt) },
    });
    return count ? null : ApiErrorCode.BookingStateConflict;
  } catch (error) {
    if (isBookingOverlap(error)) {
      return ApiErrorCode.BookingConflict;
    }
    throw error;
  }
}

function isBookingOverlap(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2039') {
    return false;
  }
  const adapterError = error.meta?.driverAdapterError;
  if (typeof adapterError !== 'object' || adapterError === null || !('cause' in adapterError)) {
    return false;
  }
  const cause = adapterError.cause;
  // The bookings table has one exclusion constraint: active specialist overlap.
  return (
    typeof cause === 'object' &&
    cause !== null &&
    'originalCode' in cause &&
    cause.originalCode === '23P01'
  );
}
