import { ServiceSpecialistsStatus } from '../enums/service-specialists-status.enum.js';
import { Prisma, type PrismaClient } from '../generated/prisma/client.js';
import type { SpecialistUpdate } from './types/specialist-update.types.js';
import type { WorkingHours } from './types/working-hours.types.js';

const managedSpecialists = {
  orderBy: [{ isActive: 'desc' }, { name: 'asc' }, { id: 'asc' }],
  select: { id: true, name: true, isActive: true },
} satisfies Prisma.Business$specialistsArgs;

export async function findManagedBusinessSpecialists(database: PrismaClient, businessId: string) {
  const business = await database.business.findUnique({
    where: { id: businessId },
    select: { specialists: managedSpecialists },
  });
  return business?.specialists ?? null;
}

export async function createManagedBusinessSpecialist(
  database: PrismaClient,
  businessId: string,
  name: string,
) {
  try {
    return await database.specialist.create({
      data: { businessId, name },
      select: managedSpecialists.select,
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
      return null;
    }
    throw error;
  }
}

export async function updateManagedBusinessSpecialist(
  database: PrismaClient,
  businessId: string,
  specialistId: string,
  update: SpecialistUpdate,
) {
  const { count } = await database.specialist.updateMany({
    where: { businessId, id: specialistId },
    data: update,
  });
  return count > 0;
}

export function replaceSpecialistWorkingDay(
  database: PrismaClient,
  businessId: string,
  specialistId: string,
  weekday: number,
  periods: WorkingHours[],
) {
  return database.$transaction(
    async (tx) => {
      const specialist = await tx.specialist.findUnique({
        where: { businessId_id: { businessId, id: specialistId } },
        select: { id: true },
      });
      if (!specialist) {
        return false;
      }

      const day = { businessId, specialistId, weekday };
      await tx.specialistWorkingPeriod.deleteMany({ where: day });
      if (periods.length) {
        await tx.specialistWorkingPeriod.createMany({
          data: periods.map((period) => ({ ...day, ...period })),
        });
      }
      return true;
    },
    { isolationLevel: 'Serializable' },
  );
}

export async function findBusinessSchedule(
  database: PrismaClient,
  businessId: string,
  specialistId?: string,
) {
  const business = await database.business.findUnique({
    where: { id: businessId },
    select: {
      timeZone: true,
      specialists: managedSpecialists,
    },
  });
  if (!business) {
    return null;
  }

  const { specialists, timeZone } = business;
  const specialist = specialistId
    ? specialists.find(({ id }) => id === specialistId)
    : specialists[0];
  if (!specialist) {
    return { specialists, schedule: null };
  }

  const workingPeriods = await database.specialistWorkingPeriod.findMany({
    where: { businessId, specialistId: specialist.id },
    orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }],
    select: { weekday: true, startMinute: true, endMinute: true },
  });
  return {
    specialists,
    schedule: { id: specialist.id, name: specialist.name, timeZone, workingPeriods },
  };
}

export async function findServiceSpecialists(
  database: PrismaClient,
  businessId: string,
  serviceId: string,
) {
  const business = await database.business.findUnique({
    where: { id: businessId },
    select: {
      services: {
        where: { id: serviceId, isActive: true },
        select: {
          specialists: {
            where: { businessId, specialist: { businessId, isActive: true } },
            orderBy: [{ specialist: { name: 'asc' } }, { specialistId: 'asc' }],
            select: { specialist: { select: { id: true, name: true } } },
          },
        },
      },
    },
  });

  if (business === null) {
    return { status: ServiceSpecialistsStatus.BusinessNotFound } as const;
  }

  const service = business.services[0];
  if (service === undefined) {
    return { status: ServiceSpecialistsStatus.ServiceNotFound } as const;
  }

  return {
    status: ServiceSpecialistsStatus.Ready,
    specialists: service.specialists.map((assignment) => assignment.specialist),
  } as const;
}
