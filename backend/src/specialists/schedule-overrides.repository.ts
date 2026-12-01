import type { PrismaClient } from '../generated/prisma/client.js';
import type { ScheduleOverrideDay } from './types/schedule-override.types.js';
import type { WorkingHours } from './types/working-hours.types.js';

export function findScheduleOverride(database: PrismaClient, day: ScheduleOverrideDay) {
  const { businessId, specialistId, date } = day;
  return database.specialist.findUnique({
    where: { businessId_id: { businessId, id: specialistId } },
    select: {
      scheduleOverrides: {
        where: { date },
        select: {
          periods: {
            orderBy: { startMinute: 'asc' },
            select: { startMinute: true, endMinute: true },
          },
        },
      },
    },
  });
}

export function replaceScheduleOverride(
  database: PrismaClient,
  day: ScheduleOverrideDay,
  periods: WorkingHours[],
) {
  return database.$transaction(
    async (transaction) => {
      const specialist = await transaction.specialist.findUnique({
        where: { businessId_id: { businessId: day.businessId, id: day.specialistId } },
        select: { id: true },
      });
      if (!specialist) {
        return false;
      }
      const { id } = await transaction.specialistScheduleOverride.upsert({
        where: { businessId_specialistId_date: day },
        create: day,
        update: {},
        select: { id: true },
      });
      await transaction.specialistOverridePeriod.deleteMany({ where: { overrideId: id } });
      if (periods.length) {
        await transaction.specialistOverridePeriod.createMany({
          data: periods.map((period) => ({ ...period, overrideId: id })),
        });
      }
      return true;
    },
    { isolationLevel: 'Serializable' },
  );
}

export async function deleteScheduleOverride(database: PrismaClient, day: ScheduleOverrideDay) {
  const { count } = await database.specialistScheduleOverride.deleteMany({ where: day });
  if (count) {
    return true;
  }
  const specialist = await database.specialist.findUnique({
    where: { businessId_id: { businessId: day.businessId, id: day.specialistId } },
    select: { id: true },
  });
  return specialist !== null;
}
