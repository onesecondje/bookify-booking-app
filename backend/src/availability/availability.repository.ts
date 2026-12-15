import type { PrismaClient } from '../generated/prisma/client.js';

export function findAvailabilitySchedule(
  database: PrismaClient,
  businessId: string,
  serviceId: string,
  specialistId: string,
  firstDate: Date,
  lastDate: Date,
  weekday?: number,
) {
  return database.business.findUnique({
    where: { id: businessId },
    select: {
      timeZone: true,
      services: {
        where: { id: serviceId, isActive: true },
        select: {
          durationMinutes: true,
          specialists: {
            where: { specialistId, specialist: { isActive: true } },
            select: {
              specialist: {
                select: {
                  workingPeriods: {
                    ...(weekday === undefined ? {} : { where: { weekday } }),
                    select: { weekday: true, startMinute: true, endMinute: true },
                  },
                  scheduleOverrides: {
                    where: { date: { gte: firstDate, lte: lastDate } },
                    select: {
                      date: true,
                      periods: { select: { startMinute: true, endMinute: true } },
                    },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
}

export function findAvailabilityTimeZone(database: PrismaClient, businessId: string) {
  return database.business.findUnique({ where: { id: businessId }, select: { timeZone: true } });
}

export function findActiveBookingsInWindow(
  database: PrismaClient,
  businessId: string,
  specialistId: string,
  windowStart: Date,
  windowEnd: Date,
  excludedBookingId?: string,
) {
  return database.booking.findMany({
    where: {
      businessId,
      specialistId,
      cancelledAt: null,
      ...(excludedBookingId && { id: { not: excludedBookingId } }),
      startsAt: { lt: windowEnd },
      endsAt: { gt: windowStart },
    },
    select: { startsAt: true, endsAt: true },
  });
}
