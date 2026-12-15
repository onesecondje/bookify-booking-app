import { Temporal } from '@js-temporal/polyfill';
import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import type { PrismaClient } from '../generated/prisma/client.js';
import { toDatabaseDate } from '../validation/local-date.js';
import {
  findActiveBookingsInWindow,
  findAvailabilitySchedule,
  findAvailabilityTimeZone,
} from './availability.repository.js';
import { generateScheduleSlots } from './schedule-slots.js';
import type { DailyAvailabilityResult, ScheduleSlot } from './types/schedule-slots.types.js';

async function loadSchedule(
  database: PrismaClient,
  businessId: string,
  serviceId: string,
  specialistId: string,
  first: Temporal.PlainDate,
  last: Temporal.PlainDate,
) {
  const business = await findAvailabilitySchedule(
    database,
    businessId,
    serviceId,
    specialistId,
    toDatabaseDate(first),
    toDatabaseDate(last),
    first.equals(last) ? first.dayOfWeek : undefined,
  );
  if (!business) {
    return { error: { code: ApiErrorCode.BusinessNotFound, message: 'Business not found.' } };
  }
  const service = business.services[0];
  if (!service) {
    return { error: { code: ApiErrorCode.ServiceNotFound, message: 'Service not found.' } };
  }
  const assignment = service.specialists[0];
  if (!assignment) {
    return {
      error: {
        code: ApiErrorCode.SpecialistNotFound,
        message: 'Specialist not found for this service.',
      },
    };
  }

  return {
    schedule: {
      timeZone: business.timeZone,
      durationMinutes: service.durationMinutes,
      ...assignment.specialist,
    },
  };
}

function calculateDay(
  schedule: NonNullable<Awaited<ReturnType<typeof loadSchedule>>['schedule']>,
  date: Temporal.PlainDate,
  now: string,
  durationMinutes = schedule.durationMinutes,
) {
  const localDate = date.toString();
  const dateMillis = toDatabaseDate(date).getTime();
  const override = schedule.scheduleOverrides.find((entry) => entry.date.getTime() === dateMillis);
  const periods = override
    ? override.periods.map((period) => ({ ...period, weekday: date.dayOfWeek }))
    : schedule.workingPeriods.filter((period) => period.weekday === date.dayOfWeek);
  const result = generateScheduleSlots({
    date: localDate,
    timeZone: schedule.timeZone,
    periods,
    durationMinutes,
    now,
  });
  return { date: localDate, timeZone: schedule.timeZone, ...result };
}

export async function getScheduleAvailability(
  database: PrismaClient,
  businessId: string,
  serviceId: string,
  specialistId: string,
  date: Temporal.PlainDate,
  durationMinutes?: number,
): Promise<DailyAvailabilityResult> {
  const result = await loadSchedule(database, businessId, serviceId, specialistId, date, date);
  if (result.error) {
    return { error: result.error };
  }
  return {
    availability: calculateDay(result.schedule, date, new Date().toISOString(), durationMinutes),
  };
}

async function loadOverlappingBookings(
  database: PrismaClient,
  businessId: string,
  specialistId: string,
  slots: readonly ScheduleSlot[],
  excludedBookingId?: string,
) {
  const first = slots[0];
  const last = slots.at(-1);
  if (!first || !last) {
    return [];
  }
  // Slots are ordered by start and have the same elapsed service duration.
  return findActiveBookingsInWindow(
    database,
    businessId,
    specialistId,
    new Date(first.startsAt),
    new Date(last.endsAt),
    excludedBookingId,
  );
}

function freeSlots(
  slots: readonly ScheduleSlot[],
  bookings: Awaited<ReturnType<typeof loadOverlappingBookings>>,
) {
  return slots.filter((slot) => {
    const startsAt = new Date(slot.startsAt);
    const endsAt = new Date(slot.endsAt);
    return !bookings.some((booking) => startsAt < booking.endsAt && booking.startsAt < endsAt);
  });
}

export async function getBookingAvailability(
  database: PrismaClient,
  businessId: string,
  serviceId: string,
  specialistId: string,
  date: Temporal.PlainDate,
  existingBooking?: { id: string; durationMinutes: number },
): Promise<DailyAvailabilityResult> {
  const result = await getScheduleAvailability(
    database,
    businessId,
    serviceId,
    specialistId,
    date,
    existingBooking?.durationMinutes,
  );
  if (result.error) {
    return result;
  }

  const { availability } = result;
  const bookings = await loadOverlappingBookings(
    database,
    businessId,
    specialistId,
    availability.slots,
    existingBooking?.id,
  );
  return {
    availability: {
      ...availability,
      slots: freeSlots(availability.slots, bookings),
    },
  };
}

export async function getMonthlyBookingAvailability(
  database: PrismaClient,
  businessId: string,
  serviceId: string,
  specialistId: string,
  firstDate?: Temporal.PlainDate,
) {
  const now = Temporal.Now.instant();
  if (!firstDate) {
    const business = await findAvailabilityTimeZone(database, businessId);
    if (!business) {
      return { error: { code: ApiErrorCode.BusinessNotFound, message: 'Business not found.' } };
    }
    firstDate = now.toZonedDateTimeISO(business.timeZone).toPlainDate().with({ day: 1 });
  }
  const lastDate = firstDate.with({ day: firstDate.daysInMonth });
  const result = await loadSchedule(
    database,
    businessId,
    serviceId,
    specialistId,
    firstDate,
    lastDate,
  );
  if (result.error) {
    return { error: result.error };
  }
  const { schedule } = result;
  const today = now.toZonedDateTimeISO(schedule.timeZone).toPlainDate();
  const days = Array.from({ length: firstDate.daysInMonth }, (_, index) => {
    const date = firstDate.with({ day: index + 1 });
    const slots =
      Temporal.PlainDate.compare(date, today) < 0
        ? []
        : calculateDay(schedule, date, now.toString()).slots;
    return { date: date.toString(), slots };
  });
  const bookings = await loadOverlappingBookings(
    database,
    businessId,
    specialistId,
    days.flatMap(({ slots }) => slots),
  );
  return {
    availability: {
      month: firstDate.toString().slice(0, 7),
      today: today.toString(),
      days: days.map(({ date, slots }) => ({ date, count: freeSlots(slots, bookings).length })),
    },
  };
}
