import type { Prisma, PrismaClient } from '../generated/prisma/client.js';
import { BookingPeriod } from './enums/booking-period.enum.js';

const summary = {
  id: true,
  startsAt: true,
  endsAt: true,
  approvedAt: true,
  cancelledAt: true,
  service: {
    select: {
      id: true,
      name: true,
      business: { select: { id: true, name: true, timeZone: true, publicPhone: true } },
    },
  },
  specialist: { select: { id: true, name: true } },
} as const;

function withBusiness<T extends Prisma.BookingGetPayload<{ select: typeof summary }>>({
  service: { business, id, name },
  ...booking
}: T) {
  return { ...booking, business, service: { id, name } };
}

export async function findCustomerBookings(
  database: PrismaClient,
  customerId: string,
  asOf: Date,
  period: BookingPeriod.Upcoming | BookingPeriod.History,
  cursor?: string,
) {
  const pageSize = 20;
  const history = period === BookingPeriod.History;
  const direction = history ? 'desc' : 'asc';
  if (cursor) {
    const anchor = await database.booking.findUnique({
      where: { id: cursor, customerId },
      select: { id: true },
    });
    if (!anchor) {
      return { bookings: [], nextCursor: null };
    }
  }

  const rows = await database.booking.findMany({
    where: { customerId, startsAt: history ? { lte: asOf } : { gt: asOf } },
    orderBy: [{ startsAt: direction }, { id: direction }],
    ...(cursor && { cursor: { id: cursor } }),
    take: cursor ? pageSize + 2 : pageSize + 1,
    select: summary,
  });
  // The anchor may have moved into history since the previous request.
  const remaining = rows[0]?.id === cursor ? rows.slice(1) : rows;
  const bookings = remaining.slice(0, pageSize).map(withBusiness);
  return {
    bookings,
    nextCursor: remaining.length > pageSize ? (bookings.at(-1)?.id ?? null) : null,
  };
}

export async function findCustomerBooking(database: PrismaClient, customerId: string, id: string) {
  const booking = await database.booking.findUnique({
    where: { id, customerId },
    select: { ...summary, customerName: true, customerPhone: true, createdAt: true },
  });
  return booking ? withBusiness(booking) : null;
}
