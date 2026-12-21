import assert from 'node:assert/strict';
import console from 'node:console';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import process from 'node:process';
import test from 'node:test';
import { URL } from 'node:url';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.ts';
import { createApp } from '../src/app.ts';
import { findBusinessBookings, moveBusinessBooking } from '../src/bookings/bookings.repository.ts';

test('Specialist selection, availability and booking HTTP contracts', async (t) => {
  const schema = `bookify_test_${randomUUID().replaceAll('-', '')}`;
  const admin = new Pool({
    connectionString: process.env.DATABASE_URL,
    connectionTimeoutMillis: 5000,
  });
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    options: `-c search_path=${schema}`,
    connectionTimeoutMillis: 5000,
  });
  const prisma = new PrismaClient({
    adapter: new PrismaPg(pool, { schema, disposeExternalPool: false }),
    log: [],
  });
  const managedBusinessId = randomUUID();
  const token = randomUUID().replaceAll('-', '');
  // Keep the booking-rule scenarios independent of the public traffic quota.
  let quotaTime = 0;
  const server = createApp(
    prisma,
    { businessId: managedBusinessId, token },
    () => (quotaTime += 15 * 60_000),
  ).listen(0, '127.0.0.1');
  try {
    await once(server, 'listening');
    await admin.query(`CREATE SCHEMA "${schema}"`);
    for (const migration of [
      '0_init',
      '20261110000100_add_specialists_and_service_assignments',
      '20261112000100_add_specialist_working_periods',
      '20261118000100_add_bookings',
      '20261119000100_add_booking_customer_contact',
      '20261126000100_add_booking_approval',
      '20261127000100_index_business_booking_list',
      '20261130000100_add_schedule_overrides',
      '20261201000100_add_business_public_phone',
      '20261201000200_add_owner_accounts',
      '20261215000100_add_customer_accounts',
    ]) {
      await pool.query(
        await readFile(
          new URL(`../prisma/migrations/${migration}/migration.sql`, import.meta.url),
          'utf8',
        ),
      );
    }
    const business = await prisma.business.create({
      data: { id: managedBusinessId, name: 'Studio', timeZone: 'Europe/Warsaw' },
    });
    const other = await prisma.business.create({
      data: { name: 'Other', timeZone: 'Europe/Kyiv' },
    });
    const makeService = (businessId, name, isActive = true) =>
      prisma.service.create({
        data: { businessId, name, isActive, durationMinutes: 30 },
      });
    const service = await makeService(business.id, 'Haircut');
    const empty = await makeService(business.id, 'Unassigned');
    const inactiveOnly = await makeService(business.id, 'Inactive specialists only');
    const inactive = await makeService(business.id, 'Inactive service', false);
    const foreign = await makeService(other.id, 'Other service');
    const first = { id: '30000000-0000-4000-8000-000000000001', name: 'Alice' };
    const second = { id: '30000000-0000-4000-8000-000000000002', name: 'Alice' };
    const alex = { id: randomUUID(), name: 'Alex' };
    const disabled = { id: randomUUID(), name: 'Aaron', isActive: false };
    const unassigned = { id: randomUUID(), name: 'Abby' };
    await prisma.specialist.createMany({
      data: [second, first, alex, disabled, unassigned].map((item) => ({
        ...item,
        businessId: business.id,
      })),
    });
    const foreignSpecialist = await prisma.specialist.create({
      data: { businessId: other.id, name: 'Other specialist' },
    });
    await prisma.specialistService.createMany({
      data: [
        ...[second, first, alex, disabled].map((item) => ({
          businessId: business.id,
          serviceId: service.id,
          specialistId: item.id,
        })),
        { businessId: business.id, serviceId: inactiveOnly.id, specialistId: disabled.id },
        { businessId: business.id, serviceId: inactive.id, specialistId: first.id },
        { businessId: business.id, serviceId: inactive.id, specialistId: unassigned.id },
        { businessId: other.id, serviceId: foreign.id, specialistId: foreignSpecialist.id },
      ],
    });
    const origin = `http://127.0.0.1:${server.address().port}`;
    await t.test('customer authentication and session isolation', async () => {
      const request = (path, method, body, token) =>
        globalThis.fetch(`${origin}/api/${path}`, {
          method,
          headers: {
            ...(body && { 'Content-Type': 'application/json' }),
            ...(token && { Authorization: `Bearer ${token}` }),
          },
          body: body && JSON.stringify(body),
        });
      const credentials = { email: 'customer@example.test', password: 'Local test password' };
      const profile = {
        ...credentials,
        email: ' Customer@Example.Test ',
        name: ' Guest ',
        phone: '+1 (555) 010-1234',
      };
      const register = (data) => request('customers/register', 'POST', data);
      const login = (data) => request('customers/login', 'POST', data);
      const session = (token, method = 'GET') =>
        request('customers/session', method, undefined, token);
      for (const invalid of [
        { name: '123' },
        { phone: 'abc' },
        { email: 'abc' },
        { password: 'short' },
      ]) {
        assert.equal((await register({ ...profile, ...invalid })).status, 400);
      }
      assert.equal((await session()).status, 401);
      const registrations = await Promise.all([
        register(profile),
        register({ ...profile, email: credentials.email }),
      ]);
      assert.deepEqual(registrations.map((r) => r.status).sort(), [201, 409]);
      const response = registrations.find((r) => r.status === 201);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      const first = await response.json();
      assert.deepEqual(Object.keys(first).sort(), ['expiresAt', 'token']);
      assert.ok(Date.parse(first.expiresAt) > Date.now());
      const account = await prisma.customerAccount.findUniqueOrThrow({
        where: { email: credentials.email },
        include: { sessions: true },
      });
      assert.equal(account.sessions.length, 1);
      assert.ok(account.passwordHash !== credentials.password);
      assert.ok(account.sessions[0].tokenHash !== first.token);
      assert.deepEqual(await (await session(first.token)).json(), {
        customer: {
          id: account.id,
          email: credentials.email,
          name: 'Guest',
          phone: '+15550101234',
        },
      });
      const wrong = await login({ ...credentials, password: 'Incorrect password' });
      const missing = await login({ ...credentials, email: 'missing@example.test' });
      assert.equal(wrong.status, 401);
      assert.equal(missing.status, 401);
      assert.deepEqual(await wrong.json(), await missing.json());
      const owner = await request('owners/register', 'POST', credentials);
      assert.equal(owner.status, 201);
      assert.equal((await session((await owner.json()).token)).status, 401);
      assert.equal((await request('owners/session', 'GET', undefined, first.token)).status, 401);
      const second = await login(credentials);
      assert.equal(second.status, 200);
      const { token } = await second.json();
      assert.equal((await session(token, 'DELETE')).status, 204);
      assert.equal((await session(token)).status, 401);
      assert.equal((await session(first.token)).status, 200);
      await prisma.customerSession.update({
        where: { id: account.sessions[0].id },
        data: { expiresAt: new Date(0) },
      });
      assert.equal((await session(first.token)).status, 401);
      assert.equal((await login(credentials)).status, 200);
      assert.equal(await prisma.customerSession.count({ where: { customerId: account.id } }), 1);
    });
    await t.test(
      'customer bookings are private and paged across businesses in both periods',
      async () => {
        const register = async (email) => {
          const response = await globalThis.fetch(origin + '/api/customers/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              email,
              password: 'Local test password',
              name: 'Profile',
              phone: '+12025550129',
            }),
          });
          assert.equal(response.status, 201);
          const { token } = await response.json();
          const { id } = await prisma.customerAccount.findUniqueOrThrow({ where: { email } });
          return { token, id };
        };
        const a = await register('visits-a@example.test');
        const b = await register('visits-b@example.test');
        const get = (path, credential = a.token) =>
          globalThis.fetch(origin + '/api/customers/bookings' + path, {
            headers: credential ? { Authorization: 'Bearer ' + credential } : {},
          });
        const read = async (path) => {
          const response = await get(path);
          assert.equal(response.status, 200);
          assert.equal(response.headers.get('cache-control'), 'no-store');
          return response.json();
        };
        for (const path of ['', '/' + randomUUID()]) {
          assert.equal((await get(path, null)).status, 401);
          assert.equal((await get(path, token)).status, 401);
        }
        for (const path of [
          '/bad',
          '?bookingPeriod=today',
          '?cursor=bad',
          '?bookingPeriod=history&bookingPeriod=upcoming',
        ]) {
          assert.equal((await get(path)).status, 400);
        }
        assert.deepEqual((await read('')).bookings, []);
        const makeBooking = (year, hour, customerId, elsewhere = false) => ({
          id: randomUUID(),
          customerId,
          customerName: 'Visit',
          customerPhone: '+12025550129',
          businessId: elsewhere ? other.id : business.id,
          serviceId: elsewhere ? foreign.id : service.id,
          specialistId: elsewhere ? foreignSpecialist.id : first.id,
          startsAt: new Date(Date.UTC(year, 1, 1, hour)),
          endsAt: new Date(Date.UTC(year, 1, 1, hour, 30)),
        });
        const visits = (year, step) => {
          const rows = Array.from({ length: 20 }, (_, i) => makeBooking(year, step * i, a.id));
          rows.push(makeBooking(year, step * 19, a.id, true));
          return rows.sort((x, y) => step * (x.startsAt - y.startsAt || x.id.localeCompare(y.id)));
        };
        const future = visits(2099, 1);
        const past = visits(2000, -1);
        future[0].approvedAt = new Date();
        future[1].cancelledAt = new Date();
        const guest = makeBooking(2099, 22, null);
        const privateVisit = makeBooking(2099, 23, b.id);
        const fixtures = [...future, ...past, guest, privateVisit];
        await prisma.booking.createMany({ data: fixtures });
        try {
          for (const [period, rows] of [
            ['upcoming', future],
            ['history', past],
          ]) {
            const query = '?bookingPeriod=' + period;
            const page = await read(query);
            assert.equal(page.bookings.length, 20);
            assert.equal(page.nextCursor, rows[19].id);
            const last = await read(query + '&cursor=' + page.nextCursor.toUpperCase());
            assert.equal(last.nextCursor, null);
            const all = [...page.bookings, ...last.bookings];
            assert.deepEqual(
              all.map((row) => row.id),
              rows.map((row) => row.id),
            );
            assert.ok(all.every((row) => !('customerPhone' in row) && !('customerId' in row)));
            const cross = all.find((row) => row.business.id === other.id);
            assert.equal(cross.business.timeZone, other.timeZone);
            assert.equal(cross.service.name, foreign.name);
            assert.equal(cross.specialist.name, foreignSpecialist.name);
          }
          const { bookings } = await read('?customerId=' + b.id);
          assert.equal(bookings[0].id, future[0].id);
          assert.ok(bookings[0].approvedAt);
          assert.ok(bookings[1].cancelledAt);
          const { booking } = await read('/' + past[0].id);
          assert.equal(booking.customerName, 'Visit');
          assert.equal(booking.customerPhone, past[0].customerPhone);
          assert.equal(booking.business.timeZone, business.timeZone);
          assert.equal((await get('/' + future[0].id, b.token)).status, 404);
          for (const id of [privateVisit.id, guest.id, randomUUID()]) {
            const response = await get('/' + id);
            assert.equal(response.status, 404);
            assert.equal((await response.json()).error.code, 'BOOKING_NOT_FOUND');
            assert.deepEqual((await read('?cursor=' + id)).bookings, []);
          }
          await prisma.customerSession.updateMany({
            where: { customerId: a.id },
            data: { expiresAt: new Date(0) },
          });
          assert.equal((await get('')).status, 401);
          assert.equal((await get('/' + future[0].id)).status, 401);
        } finally {
          await prisma.booking.deleteMany({ where: { id: { in: fixtures.map((row) => row.id) } } });
        }
      },
    );
    await t.test(
      'owner sessions isolate business management and are revoked on sign-out',
      async () => {
        const ownerRequest = (path, method, body, sessionToken) =>
          globalThis.fetch(`${origin}/api/${path}`, {
            method,
            headers: {
              ...(body && { 'Content-Type': 'application/json' }),
              ...(sessionToken && { Authorization: `Bearer ${sessionToken}` }),
            },
            body: body && JSON.stringify(body),
          });
        const credentials = { email: 'owner-a@example.test', password: 'Local test password' };
        const registration = await ownerRequest('owners/register', 'POST', credentials);
        assert.equal(registration.status, 201);
        const { token: ownerA } = await registration.json();
        const secondRegistration = await ownerRequest('owners/register', 'POST', {
          ...credentials,
          email: 'owner-b@example.test',
        });
        assert.equal(secondRegistration.status, 201);
        const { token: ownerB } = await secondRegistration.json();
        assert.equal(
          (
            await ownerRequest('owners/register', 'POST', {
              ...credentials,
              email: 'OWNER-A@example.test',
            })
          ).status,
          409,
        );
        assert.equal(
          (
            await ownerRequest('owners/login', 'POST', {
              ...credentials,
              password: 'Incorrect password',
            })
          ).status,
          401,
        );
        const signIn = await ownerRequest('owners/login', 'POST', credentials);
        assert.equal(signIn.status, 200);
        const { token: signedIn } = await signIn.json();

        const profile = { name: 'Owner A Studio', timeZone: 'Europe/Warsaw' };
        assert.equal((await ownerRequest('owners/business', 'POST', profile)).status, 401);
        const setup = await ownerRequest('owners/business', 'POST', profile, ownerA);
        assert.equal(setup.status, 201);
        const { business: ownedBusiness } = await setup.json();
        assert.equal((await ownerRequest('owners/business', 'POST', profile, ownerA)).status, 409);

        const setupB = await ownerRequest(
          'owners/business',
          'POST',
          {
            ...profile,
            name: 'Owner B Studio',
          },
          ownerB,
        );
        assert.equal(setupB.status, 201);
        const { business: otherOwnedBusiness } = await setupB.json();
        const session = await ownerRequest('owners/session', 'GET', undefined, signedIn);
        assert.deepEqual(await session.json(), { business: ownedBusiness });
        const specialistsPath = (id) => `businesses/${id}/manage/specialists`;
        const ownedPath = specialistsPath(ownedBusiness.id);
        const foreignPath = specialistsPath(otherOwnedBusiness.id);
        assert.equal((await ownerRequest(ownedPath, 'GET', undefined, signedIn)).status, 200);
        assert.equal((await ownerRequest(foreignPath, 'GET', undefined, signedIn)).status, 403);
        assert.equal(
          (await ownerRequest(foreignPath, 'POST', { name: 'Specialist' }, signedIn)).status,
          403,
        );
        assert.equal(
          (await ownerRequest(ownedPath, 'POST', { name: 'Specialist' }, signedIn)).status,
          201,
        );
        assert.equal((await ownerRequest(`businesses/${ownedBusiness.id}`, 'GET')).status, 200);

        assert.equal(
          (await ownerRequest('owners/session', 'DELETE', undefined, signedIn)).status,
          204,
        );
        assert.equal((await ownerRequest(ownedPath, 'GET', undefined, signedIn)).status, 401);
        assert.equal((await ownerRequest(ownedPath, 'GET', undefined, ownerA)).status, 200);
      },
    );
    const request = (businessId = business.id, serviceId = service.id, query = '') =>
      globalThis.fetch(
        `${origin}/api/businesses/${businessId}/services/${serviceId}/specialists${query}`,
      );
    const expectError = async (response, status, code, message) => {
      assert.equal(response.status, status);
      assert.deepEqual(await response.json(), { error: { code, message } });
    };

    await t.test(
      'managed catalogue includes inactive services and all assignments for its business',
      async () => {
        const url = (id) => `${origin}/api/businesses/${id}/manage/services`;
        const headers = { Authorization: `Bearer ${token}` };
        assert.equal((await globalThis.fetch(url(business.id))).status, 401);
        assert.equal((await globalThis.fetch(url(other.id), { headers })).status, 403);

        const response = await globalThis.fetch(url(business.id), { headers });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('cache-control'), 'no-store');
        const { services } = await response.json();
        assert.deepEqual(
          services.map(({ id }) => id),
          [service.id, inactive.id, inactiveOnly.id, empty.id],
        );
        assert.deepEqual(services[0], {
          id: service.id,
          name: service.name,
          durationMinutes: 30,
          isActive: true,
          specialists: [disabled, alex, first, second].map((specialist) => ({
            isActive: true,
            ...specialist,
          })),
        });
        assert.equal(services[1].isActive, false);
        assert.deepEqual(
          services[1].specialists,
          [unassigned, first].map((specialist) => ({
            isActive: true,
            ...specialist,
          })),
        );
        assert.deepEqual(services[3].specialists, []);
      },
    );

    await t.test(
      'weekly schedule requires business access and returns sorted working periods',
      async () => {
        const scheduleUrl = (id) => `${origin}/api/businesses/${id}/schedule`;
        const headers = { Authorization: `Bearer ${token}` };
        const unauthorized = await globalThis.fetch(scheduleUrl(business.id));
        assert.equal(unauthorized.status, 401);
        assert.equal(unauthorized.headers.get('www-authenticate'), 'Bearer');
        assert.equal((await globalThis.fetch(scheduleUrl(other.id), { headers })).status, 403);

        const workingPeriods = [
          { weekday: 1, startMinute: 540, endMinute: 780 },
          { weekday: 1, startMinute: 840, endMinute: 1080 },
          { weekday: 7, startMinute: 1380, endMinute: 1440 },
        ];
        await prisma.specialistWorkingPeriod.createMany({
          data: [...workingPeriods].reverse().map((period) => ({
            ...period,
            businessId: business.id,
            specialistId: unassigned.id,
          })),
        });
        const response = await globalThis.fetch(scheduleUrl(business.id), { headers });
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('cache-control'), 'no-store');
        const specialists = [unassigned, alex, first, second, disabled].map((specialist) => ({
          isActive: true,
          ...specialist,
        }));
        assert.deepEqual(await response.json(), {
          specialists,
          schedule: { ...unassigned, timeZone: 'Europe/Warsaw', workingPeriods },
        });

        const select = (id) =>
          globalThis.fetch(`${scheduleUrl(business.id)}?specialistId=${id}`, { headers });
        const selected = await select(disabled.id.toUpperCase());
        assert.equal(selected.status, 200);
        assert.deepEqual(await selected.json(), {
          specialists,
          schedule: {
            id: disabled.id,
            name: disabled.name,
            timeZone: 'Europe/Warsaw',
            workingPeriods: [],
          },
        });
        const foreignSchedule = await select(foreignSpecialist.id);
        assert.equal(foreignSchedule.status, 200);
        assert.deepEqual(await foreignSchedule.json(), { specialists, schedule: null });
        for (const invalidId of ['invalid', `${alex.id}&specialistId=${first.id}`]) {
          await expectError(
            await select(invalidId),
            400,
            'INVALID_SPECIALIST_ID',
            'specialistId must be a valid UUID.',
          );
        }

        const editUrl = `${scheduleUrl(business.id)}/${unassigned.id}`;
        const replace = (day, periods, access = headers, url = editUrl) =>
          globalThis.fetch(`${url}/${day}`, {
            method: 'PUT',
            headers: { ...access, 'Content-Type': 'application/json' },
            body: JSON.stringify({ periods }),
          });
        const replacement = [
          { startMinute: 600, endMinute: 720 },
          { startMinute: 720, endMinute: 780 },
        ];
        assert.equal((await replace(1, replacement, {})).status, 401);
        assert.equal(
          (
            await replace(
              1,
              replacement,
              headers,
              `${scheduleUrl(other.id)}/${foreignSpecialist.id}`,
            )
          ).status,
          403,
        );
        assert.equal(
          (
            await replace(
              1,
              replacement,
              headers,
              `${scheduleUrl(business.id)}/${foreignSpecialist.id}`,
            )
          ).status,
          404,
        );
        assert.equal((await replace(8, replacement)).status, 400);
        assert.equal(
          (await replace(1, [replacement[0], { startMinute: 719, endMinute: 780 }])).status,
          400,
        );
        assert.deepEqual(
          (await (await select(unassigned.id)).json()).schedule.workingPeriods,
          workingPeriods,
        );
        assert.equal((await replace(1, replacement)).status, 204);
        assert.deepEqual((await (await select(unassigned.id)).json()).schedule.workingPeriods, [
          ...replacement.map((period) => ({ weekday: 1, ...period })),
          workingPeriods[2],
        ]);
        assert.equal((await replace(1, [])).status, 204);
        assert.deepEqual((await (await select(unassigned.id)).json()).schedule.workingPeriods, [
          workingPeriods[2],
        ]);

        const competing = [{ startMinute: 900, endMinute: 960 }];
        const saves = await Promise.all([replace(6, replacement), replace(6, competing)]);
        assert(saves.every(({ status }) => status === 204 || status === 409));
        assert(saves.some(({ status }) => status === 204));
        const updated = (await (await select(unassigned.id)).json()).schedule.workingPeriods;
        const saturday = updated.filter(({ weekday }) => weekday === 6);
        const written = saturday.length === replacement.length ? replacement : competing;
        assert.deepEqual(
          saturday,
          written.map((period) => ({ weekday: 6, ...period })),
        );
      },
    );

    await t.test(
      'availability returns scoped schedule slots and validates request inputs',
      async () => {
        const date = '2099-01-05';
        await prisma.specialistWorkingPeriod.create({
          data: {
            businessId: business.id,
            specialistId: first.id,
            weekday: 1,
            startMinute: 540,
            endMinute: 585,
          },
        });
        const availability = (
          specialistId = first.id,
          serviceId = service.id,
          businessId = business.id,
          query = `date=${date}`,
        ) => request(businessId, serviceId, `/${specialistId}/availability?${query}`);

        const response = await availability();
        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), {
          date,
          timeZone: 'Europe/Warsaw',
          unresolvedPeriodCount: 0,
          slots: [
            { startsAt: `${date}T08:00:00Z`, endsAt: `${date}T08:30:00Z` },
            { startsAt: `${date}T08:15:00Z`, endsAt: `${date}T08:45:00Z` },
          ],
        });
        for (const emptyResponse of [
          await availability(second.id),
          await availability(first.id, service.id, business.id, 'date=2099-01-06'),
          await availability(first.id, service.id, business.id, 'date=2000-01-03'),
        ]) {
          assert.equal(emptyResponse.status, 200);
          assert.deepEqual((await emptyResponse.json()).slots, []);
        }
        for (const [errorResponse, status, code] of [
          [await availability('invalid'), 400, 'INVALID_SPECIALIST_ID'],
          [await availability(first.id, 'invalid'), 400, 'INVALID_SERVICE_ID'],
          [await availability(first.id, service.id, 'invalid'), 400, 'INVALID_BUSINESS_ID'],
          [await availability(first.id, service.id, randomUUID()), 404, 'BUSINESS_NOT_FOUND'],
          [await availability(first.id, foreign.id), 404, 'SERVICE_NOT_FOUND'],
          [await availability(first.id, inactive.id), 404, 'SERVICE_NOT_FOUND'],
          ...(await Promise.all(
            [unassigned.id, disabled.id, foreignSpecialist.id].map(async (id) => [
              await availability(id),
              404,
              'SPECIALIST_NOT_FOUND',
            ]),
          )),
        ]) {
          assert.equal(errorResponse.status, status);
          assert.equal((await errorResponse.json()).error.code, code);
        }
        for (const query of ['', 'date=2099-02-30', `date=${date}&date=${date}`]) {
          await expectError(
            await availability(first.id, service.id, business.id, query),
            400,
            'INVALID_DATE',
            'date must be a valid YYYY-MM-DD date.',
          );
        }

        const month = await availability(first.id, service.id, business.id, 'month=2099-01');
        assert.equal(month.status, 200);
        const summary = await month.json();
        assert.equal(summary.month, '2099-01');
        assert.equal(summary.days.length, 31);
        assert.deepEqual(summary.days.slice(4, 6), [
          { date, count: 2 },
          { date: '2099-01-06', count: 0 },
        ]);
        const current = await availability(first.id, service.id, business.id, 'month=current');
        assert.equal(current.status, 200);
        const currentSummary = await current.json();
        assert.equal(currentSummary.month, currentSummary.today.slice(0, 7));
        assert.equal(
          (await availability(unassigned.id, service.id, business.id, 'month=2099-01')).status,
          404,
        );
        for (const query of [
          'month=2099-13',
          'month=2099-1',
          'month=2099-01&month=2099-02',
          `month=2099-01&date=${date}`,
        ]) {
          assert.equal((await availability(first.id, service.id, business.id, query)).status, 400);
        }
      },
    );

    await t.test(
      'date overrides replace weekly hours for availability and new bookings',
      async () => {
        const date = '2099-01-12';
        const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
        const url = (target = business.id, specialist = first.id, day = date) =>
          `${origin}/api/businesses/${target}/schedule/${specialist}/overrides/${day}`;
        const put = (periods, target = url(), credentials = headers) =>
          globalThis.fetch(target, {
            method: 'PUT',
            headers: credentials,
            body: JSON.stringify({ periods }),
          });
        const get = () => globalThis.fetch(url(), { headers });
        const remove = () => globalThis.fetch(url(), { headers, method: 'DELETE' });
        const slots = async (day = date) => {
          const response = await request(
            business.id,
            service.id,
            `/${first.id}/availability?date=${day}`,
          );
          assert.equal(response.status, 200);
          const { slots } = await response.json();
          const month = await request(
            business.id,
            service.id,
            `/${first.id}/availability?month=${day.slice(0, 7)}`,
          );
          assert.equal(month.status, 200);
          assert.equal(
            (await month.json()).days.find((entry) => entry.date === day)?.count,
            slots.length,
          );
          return slots;
        };
        const book = (startsAt) =>
          globalThis.fetch(
            `${origin}/api/businesses/${business.id}/services/${service.id}/specialists/${first.id}/bookings`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                date,
                startsAt,
                customerName: 'Example Guest',
                customerPhone: '+12025550123',
              }),
            },
          );

        assert.equal((await put([], url(), { 'Content-Type': 'application/json' })).status, 401);
        assert.equal((await put([], url(other.id, foreignSpecialist.id))).status, 403);
        assert.equal((await put([], url(business.id, foreignSpecialist.id))).status, 404);
        assert.equal((await put([], url(business.id, first.id, '2099-02-30'))).status, 400);
        assert.equal(
          (
            await put([
              { startMinute: 500, endMinute: 600 },
              { startMinute: 590, endMinute: 640 },
            ])
          ).status,
          400,
        );
        assert.deepEqual(await (await get()).json(), { date, override: null });
        const weekly = await slots();
        assert.equal(weekly[0].startsAt, `${date}T08:00:00Z`);
        const nextWeek = await slots('2099-01-19');

        const late = { startMinute: 900, endMinute: 930 };
        const early = { startMinute: 30, endMinute: 60 };
        assert.equal((await put([late, early])).status, 204);
        assert.deepEqual(await (await get()).json(), {
          date,
          override: { periods: [early, late] },
        });
        const { id: overrideId } = await prisma.specialistScheduleOverride.findFirstOrThrow({
          where: { businessId: business.id, specialistId: first.id },
        });
        await assert.rejects(
          pool.query('INSERT INTO specialist_override_periods VALUES ($1, 40, 70)', [overrideId]),
          { code: '23P01' },
        );
        await assert.rejects(
          pool.query('INSERT INTO specialist_override_periods VALUES ($1, 1430, 1450)', [
            overrideId,
          ]),
          { code: '23514' },
        );
        assert.deepEqual(
          (await slots()).map(({ startsAt }) => startsAt),
          ['2099-01-11T23:30:00Z', `${date}T14:00:00Z`],
        );
        assert.equal((await book(weekly[0].startsAt)).status, 409);
        const response = await book(`${date}T14:00:00Z`);
        assert.equal(response.status, 201);
        const { booking } = await response.json();
        const where = { id: booking.id };
        const saved = await prisma.booking.findUniqueOrThrow({ where });
        try {
          assert.equal((await put([])).status, 204);
          assert.deepEqual(await (await get()).json(), { date, override: { periods: [] } });
          assert.deepEqual(await slots(), []);
          assert.deepEqual(await slots('2099-01-19'), nextWeek);
          assert.equal((await book(weekly[0].startsAt)).status, 409);
          assert.equal((await remove()).status, 204);
          assert.equal((await remove()).status, 204);
          assert.deepEqual(await (await get()).json(), { date, override: null });
          assert.deepEqual(await slots(), weekly);
          assert.deepEqual(await prisma.booking.findUniqueOrThrow({ where }), saved);
          const edits = [[early], [late]];
          const results = await Promise.all(edits.map((periods) => put(periods)));
          assert.ok(results.some(({ status }) => status === 204));
          assert.ok(results.every(({ status }) => status === 204 || status === 409));
          const final = (await (await get()).json()).override.periods;
          assert.ok(
            edits.some(
              ([period], index) =>
                results[index].status === 204 &&
                final.length === 1 &&
                final[0].startMinute === period.startMinute &&
                final[0].endMinute === period.endMinute,
            ),
          );
          assert.equal((await remove()).status, 204);
        } finally {
          await prisma.booking.delete({ where });
        }
      },
    );

    await t.test(
      'availability removes overlapping active bookings until cancellation',
      async () => {
        const date = '2099-01-07';
        const otherService = await makeService(business.id, 'Other assigned service');
        await prisma.specialistService.create({
          data: { businessId: business.id, specialistId: first.id, serviceId: otherService.id },
        });
        await prisma.specialistWorkingPeriod.create({
          data: {
            businessId: business.id,
            specialistId: first.id,
            weekday: 3,
            startMinute: 525,
            endMinute: 615,
          },
        });
        const time = (clock) => `${date}T${clock}:00Z`;
        const getStarts = async () => {
          const response = await request(
            business.id,
            service.id,
            `/${first.id}/availability?date=${date}`,
          );
          assert.equal(response.status, 200);
          const availability = await response.json();
          assert.equal(availability.timeZone, 'Europe/Warsaw');
          assert.equal(availability.unresolvedPeriodCount, 0);
          const month = await request(
            business.id,
            service.id,
            `/${first.id}/availability?month=${date.slice(0, 7)}`,
          );
          assert.equal(month.status, 200);
          assert.equal(
            (await month.json()).days.find((entry) => entry.date === date)?.count,
            availability.slots.length,
          );
          return availability.slots.map(({ startsAt }) => startsAt);
        };
        const create = (specialistId, serviceId, startsAt, endsAt) =>
          prisma.booking.create({
            data: {
              businessId: business.id,
              specialistId,
              serviceId,
              startsAt: new Date(startsAt),
              endsAt: new Date(endsAt),
            },
          });
        const expected = ['07:45', '08:00', '08:15', '08:30', '08:45'].map(time);
        assert.deepEqual(await getStarts(), expected);
        await prisma.service.update({
          where: { id: otherService.id },
          data: { durationMinutes: 60 },
        });
        const longerService = await request(
          business.id,
          otherService.id,
          `/${first.id}/availability?month=${date.slice(0, 7)}`,
        );
        assert.equal(longerService.status, 200);
        assert.equal(
          (await longerService.json()).days.find((entry) => entry.date === date)?.count,
          3,
        );
        const otherSpecialistBooking = await create(
          second.id,
          service.id,
          time('07:45'),
          time('09:15'),
        );
        const blocking = await create(first.id, otherService.id, time('08:15'), time('08:45'));
        assert.deepEqual(await getStarts(), ['07:45', '08:45'].map(time));

        await prisma.booking.update({
          where: { id: blocking.id },
          data: { cancelledAt: new Date() },
        });
        assert.deepEqual(await getStarts(), expected);
        const overnight = await create(
          first.id,
          otherService.id,
          '2099-01-06T23:30:00Z',
          time('09:15'),
        );
        assert.deepEqual(await getStarts(), []);

        await prisma.booking.deleteMany({
          where: { id: { in: [otherSpecialistBooking.id, blocking.id, overnight.id] } },
        });
      },
    );

    await t.test(
      'business bookings require credentials and scope contacts to the managed business',
      async () => {
        const list = (id, authorization) =>
          globalThis.fetch(`${origin}/api/businesses/${id}/bookings`, {
            headers: authorization ? { Authorization: authorization } : {},
          });
        for (const authorization of [undefined, `Bearer ${'x'.repeat(32)}`]) {
          const response = await list(business.id, authorization);
          assert.equal(response.headers.get('www-authenticate'), 'Bearer');
          await expectError(response, 401, 'UNAUTHORIZED', 'Business credentials are required.');
        }
        for (const id of [other.id, randomUUID()]) {
          await expectError(
            await list(id, `Bearer ${token}`),
            403,
            'FORBIDDEN',
            'Access to this business is forbidden.',
          );
        }

        const add = (businessId, serviceId, specialistId, day, extra = {}) =>
          prisma.booking.create({
            data: {
              businessId,
              serviceId,
              specialistId,
              startsAt: new Date(`${day}T08:00:00Z`),
              endsAt: new Date(`${day}T08:30:00Z`),
              ...extra,
            },
          });
        const cancelled = await add(business.id, service.id, first.id, '2099-01-09', {
          approvedAt: new Date('2098-12-31T00:00:00Z'),
          cancelledAt: new Date('2099-01-01T00:00:00Z'),
        });
        const upcoming = await add(business.id, service.id, first.id, '2099-01-08', {
          customerName: 'Example Customer',
          customerPhone: '+12025550123',
        });
        const past = await add(business.id, service.id, first.id, '2000-01-01');
        const crossBusiness = await add(other.id, foreign.id, foreignSpecialist.id, '2099-01-08', {
          customerName: 'Other Customer',
          customerPhone: '+12025550124',
        });
        try {
          const response = await list(business.id.toUpperCase(), `Bearer ${token}`);
          assert.equal(response.status, 200);
          assert.equal(response.headers.get('cache-control'), 'no-store');
          const { asOf, ...page } = await response.json();
          assert.equal(new Date(asOf).toISOString(), asOf);
          assert.deepEqual(page, {
            timeZone: business.timeZone,
            bookings: [upcoming, cancelled].map((booking) => ({
              id: booking.id,
              startsAt: booking.startsAt.toISOString(),
              endsAt: booking.endsAt.toISOString(),
              approvedAt: booking.approvedAt?.toISOString() ?? null,
              cancelledAt: booking.cancelledAt?.toISOString() ?? null,
              customerName: booking.customerName,
              customerPhone: booking.customerPhone,
              service: { id: service.id, name: 'Haircut' },
              specialist: { id: first.id, name: first.name },
            })),
            nextCursor: null,
          });
        } finally {
          await prisma.booking.deleteMany({
            where: { id: { in: [upcoming.id, cancelled.id, past.id, crossBusiness.id] } },
          });
        }
      },
    );

    await t.test(
      'filters and pages future bookings without skipping a changed cursor booking',
      async () => {
        const readPage = async (query) =>
          globalThis.fetch(`${origin}/api/businesses/${business.id}/bookings${query}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
        for (const query of [
          '?bookingStatus=invalid',
          '?bookingPeriod=invalid',
          '?bookingStatus=all&bookingStatus=rejected',
          '?cursor=bad',
          '?specialistId=bad',
          `?specialistId=${first.id}&specialistId=${second.id}`,
        ]) {
          await expectError(
            await readPage(query),
            400,
            'INVALID_BOOKING_QUERY',
            'Provide a valid booking status, period, specialist ID, and cursor.',
          );
        }
        const approvedAt = new Date('2099-01-01T00:00:00Z');
        const base = Date.parse('2099-02-01T00:00:00Z');
        const confirmed = Array.from({ length: 52 }, (_, offset) => ({
          id: randomUUID(),
          businessId: business.id,
          specialistId: first.id,
          serviceId: service.id,
          startsAt: new Date(base + offset * 3_600_000),
          endsAt: new Date(base + offset * 3_600_000 + 1_800_000),
          approvedAt,
        }));
        const firstBooking = confirmed[0];
        const rejected = {
          ...firstBooking,
          id: randomUUID(),
          approvedAt: null,
          cancelledAt: approvedAt,
        };
        const pending = {
          ...firstBooking,
          id: randomUUID(),
          specialistId: second.id,
          approvedAt: null,
        };
        const cancelled = { ...firstBooking, id: randomUUID(), cancelledAt: approvedAt };
        const foreignCursor = {
          ...firstBooking,
          id: randomUUID(),
          businessId: other.id,
          specialistId: foreignSpecialist.id,
          serviceId: foreign.id,
        };
        const historical = confirmed.map((booking, index) => ({
          ...booking,
          id: randomUUID(),
          startsAt: new Date(Date.UTC(2000, 1, 1, index)),
          endsAt: new Date(Date.UTC(2000, 1, 1, index, 30)),
        }));
        const fixtures = [...confirmed, rejected, pending, cancelled, foreignCursor, ...historical];
        await prisma.booking.createMany({ data: fixtures });
        try {
          const getPage = async (query) => {
            const response = await readPage(query);
            assert.equal(response.status, 200);
            const { bookings, nextCursor } = await response.json();
            return { ids: bookings.map(({ id }) => id), nextCursor };
          };
          const page = await getPage('?bookingStatus=confirmed');
          assert.deepEqual(await getPage(`?bookingStatus=pending&specialistId=${second.id}`), {
            ids: [pending.id],
            nextCursor: null,
          });
          assert.deepEqual(await getPage(`?bookingStatus=pending&specialistId=${first.id}`), {
            ids: [],
            nextCursor: null,
          });
          assert.deepEqual(await getPage(`?specialistId=${foreignSpecialist.id}`), {
            ids: [],
            nextCursor: null,
          });
          const confirmedIds = confirmed.map(({ id }) => id);
          assert.deepEqual(page, { ids: confirmedIds.slice(0, 50), nextCursor: confirmedIds[49] });
          assert.deepEqual(await getPage('?bookingStatus=rejected'), {
            ids: [rejected.id],
            nextCursor: null,
          });
          const historyIds = historical.map(({ id }) => id).reverse();
          const historyQuery = '?bookingPeriod=history&bookingStatus=confirmed';
          const historyPage = await getPage(historyQuery);
          assert.deepEqual(historyPage, {
            ids: historyIds.slice(0, 50),
            nextCursor: historyIds[49],
          });
          assert.deepEqual(await getPage(`${historyQuery}&cursor=${historyPage.nextCursor}`), {
            ids: historyIds.slice(50),
            nextCursor: null,
          });
          assert.deepEqual(await getPage(`?cursor=${foreignCursor.id}`), {
            ids: [],
            nextCursor: null,
          });

          const firstPage = await getPage('');
          const allIds = [
            ...[firstBooking.id, rejected.id, pending.id, cancelled.id].sort(),
            ...confirmedIds.slice(1),
          ];
          assert.deepEqual(firstPage, { ids: allIds.slice(0, 50), nextCursor: allIds[49] });
          assert.deepEqual(await getPage(`?cursor=${firstPage.nextCursor}`), {
            ids: allIds.slice(50),
            nextCursor: null,
          });

          await prisma.booking.update({
            where: { id: page.nextCursor },
            data: { cancelledAt: approvedAt },
          });
          assert.deepEqual(await getPage(`?bookingStatus=confirmed&cursor=${page.nextCursor}`), {
            ids: confirmedIds.slice(50),
            nextCursor: null,
          });
        } finally {
          await prisma.booking.deleteMany({ where: { id: { in: fixtures.map(({ id }) => id) } } });
        }
      },
    );

    await t.test('today uses local day boundaries across the spring clock change', async () => {
      const now = new Date('2026-03-29T12:00:00Z');
      const fixtures = [
        ['2026-03-28T22:59:59.999Z', first.id],
        ['2026-03-28T23:00:00.000Z', first.id],
        ['2026-03-29T12:30:00.000Z', second.id],
        ['2026-03-29T21:59:59.999Z', first.id],
        ['2026-03-29T22:00:00.000Z', first.id],
      ].map(([time, specialistId]) => ({
        id: randomUUID(),
        businessId: business.id,
        serviceId: service.id,
        specialistId,
        startsAt: new Date(time),
        endsAt: new Date(Date.parse(time) + 1),
      }));
      await prisma.booking.createMany({ data: fixtures });
      try {
        const getIds = async (filters) => {
          const { bookings, timeZone, asOf } = await findBusinessBookings(
            prisma,
            business.id,
            now,
            {
              period: 'today',
              filter: 'pending',
              ...filters,
            },
          );
          assert.equal(timeZone, 'Europe/Warsaw');
          assert.deepEqual(asOf, now);
          return bookings.map(({ id }) => id);
        };
        assert.deepEqual(
          await getIds(),
          fixtures.slice(1, 4).map(({ id }) => id),
        );
        assert.deepEqual(await getIds({ specialistId: first.id }), [
          fixtures[1].id,
          fixtures[3].id,
        ]);
        assert.deepEqual(await getIds({ cursor: fixtures[0].id }), []);
        assert.deepEqual(await getIds({ specialistId: first.id, cursor: fixtures[2].id }), []);
        assert.deepEqual(await getIds({ specialistId: first.id, cursor: fixtures[1].id }), [
          fixtures[3].id,
        ]);
      } finally {
        await prisma.booking.deleteMany({ where: { id: { in: fixtures.map(({ id }) => id) } } });
      }
    });

    await t.test('creates a server-validated booking and maps overlaps to HTTP 409', async () => {
      const date = '2099-01-06';
      const startsAt = `${date}T08:00:00Z`;
      const body = {
        date,
        startsAt,
        customerName: '  Example Customer  ',
        customerPhone: '+1 (202) 555-0123',
      };
      await prisma.specialistWorkingPeriod.create({
        data: {
          businessId: business.id,
          specialistId: first.id,
          weekday: 2,
          startMinute: 540,
          endMinute: 720,
        },
      });
      const book = (
        payload = body,
        specialistId = first.id,
        serviceId = service.id,
        businessId = business.id,
      ) =>
        globalThis.fetch(
          `${origin}/api/businesses/${businessId}/services/${serviceId}/specialists/${specialistId}/bookings`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          },
        );
      for (const [response, status, code] of [
        [await book([]), 400, 'INVALID_BOOKING_BODY'],
        [await book({ ...body, date: '2099-02-29' }), 400, 'INVALID_DATE'],
        [await book({ date }), 400, 'INVALID_STARTS_AT'],
        [await book({ ...body, customerName: undefined }), 400, 'INVALID_CUSTOMER_NAME'],
        [await book({ ...body, customerName: '   ' }), 400, 'INVALID_CUSTOMER_NAME'],
        [await book({ ...body, customerName: 'x'.repeat(101) }), 400, 'INVALID_CUSTOMER_NAME'],
        [await book({ ...body, customerName: '12345' }), 400, 'INVALID_CUSTOMER_NAME'],
        [await book({ ...body, customerName: 'Олена2' }), 400, 'INVALID_CUSTOMER_NAME'],
        [await book({ ...body, customerName: '--' }), 400, 'INVALID_CUSTOMER_NAME'],
        [await book({ ...body, customerPhone: undefined }), 400, 'INVALID_CUSTOMER_PHONE'],
        [await book({ ...body, customerPhone: 2025550123 }), 400, 'INVALID_CUSTOMER_PHONE'],
        [await book({ ...body, customerPhone: '12345' }), 400, 'INVALID_CUSTOMER_PHONE'],
        [await book({ ...body, customerPhone: '1234567890123456' }), 400, 'INVALID_CUSTOMER_PHONE'],
        [await book({ ...body, customerPhone: '2025550123 ext 1' }), 400, 'INVALID_CUSTOMER_PHONE'],
        [await book({ ...body, startsAt: `${date}T09:00:00+01:00` }), 400, 'INVALID_STARTS_AT'],
        [await book(body, 'bad'), 400, 'INVALID_SPECIALIST_ID'],
        [await book(body, first.id, 'bad'), 400, 'INVALID_SERVICE_ID'],
        [await book(body, first.id, service.id, 'bad'), 400, 'INVALID_BUSINESS_ID'],
        [await book(body, first.id, service.id, randomUUID()), 404, 'BUSINESS_NOT_FOUND'],
        [await book(body, first.id, foreign.id), 404, 'SERVICE_NOT_FOUND'],
        [await book(body, first.id, inactive.id), 404, 'SERVICE_NOT_FOUND'],
        [await book(body, unassigned.id), 404, 'SPECIALIST_NOT_FOUND'],
        [await book(body, disabled.id), 404, 'SPECIALIST_NOT_FOUND'],
        [await book(body, foreignSpecialist.id), 404, 'SPECIALIST_NOT_FOUND'],
        [await book({ ...body, startsAt: `${date}T08:01:00Z` }), 409, 'SLOT_UNAVAILABLE'],
        [await book({ ...body, startsAt: `${date}T07:45:00Z` }), 409, 'SLOT_UNAVAILABLE'],
        [await book({ ...body, startsAt: `${date}T10:45:00Z` }), 409, 'SLOT_UNAVAILABLE'],
        [await book({ ...body, date: '2099-01-05' }), 409, 'SLOT_UNAVAILABLE'],
        [
          await book({ ...body, date: '2000-01-04', startsAt: '2000-01-04T08:00:00Z' }),
          409,
          'SLOT_UNAVAILABLE',
        ],
      ]) {
        assert.equal(response.status, status);
        assert.equal((await response.json()).error.code, code);
      }
      assert.equal(await prisma.booking.count(), 0);

      const email = 'booking@example.test';
      const registration = await globalThis.fetch(origin + '/api/customers/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          password: 'Local test password',
          name: 'Profile',
          phone: body.customerPhone,
        }),
      });
      assert.equal(registration.status, 201);
      const { token: customerToken } = await registration.json();
      const account = await prisma.customerAccount.findUniqueOrThrow({ where: { email } });
      const signedBook = (credential) =>
        globalThis.fetch(
          `${origin}/api/businesses/${business.id}/services/${service.id}/specialists/${first.id}/bookings`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + credential },
            body: JSON.stringify({
              ...body,
              customerId: randomUUID(),
              customerPhone: '+12025550129',
              startsAt: date + 'T08:30:00Z',
            }),
          },
        );
      assert.equal((await signedBook(token)).status, 401);
      const created = await book({ ...body, customerId: account.id, endsAt: `${date}T08:01:00Z` });
      assert.equal(created.status, 201);
      const { booking } = await created.json();
      assert.deepEqual(booking, {
        id: booking.id,
        businessId: business.id,
        serviceId: service.id,
        specialistId: first.id,
        startsAt: `${date}T08:00:00.000Z`,
        endsAt: `${date}T08:30:00.000Z`,
      });
      const persisted = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      assert.equal(persisted.customerId, null);
      assert.equal(persisted.approvedAt, null);
      assert.equal(persisted.cancelledAt, null);
      assert.equal(persisted.customerName, 'Example Customer');
      assert.equal(persisted.customerPhone, '+12025550123');
      assert.equal(persisted.endsAt.toISOString(), booking.endsAt);
      await expectError(
        await book({ ...body, startsAt: `${date}T08:15:00Z` }),
        409,
        'BOOKING_CONFLICT',
        'The selected time overlaps an existing booking.',
      );
      const adjacentResponse = await signedBook(customerToken);
      assert.equal(adjacentResponse.status, 201);
      const { booking: adjacent } = await adjacentResponse.json();
      const linked = await prisma.booking.findUniqueOrThrow({ where: { id: adjacent.id } });
      assert.equal(linked.customerId, account.id);
      assert.equal(linked.customerName, 'Example Customer');
      assert.equal(linked.customerPhone, '+12025550129');
      assert.equal(linked.approvedAt, null);
      await prisma.customerSession.updateMany({
        where: { customerId: account.id },
        data: { expiresAt: new Date(0) },
      });
      assert.equal((await signedBook(customerToken)).status, 401);
      const isSlotAvailable = async () => {
        const response = await request(
          business.id,
          service.id,
          `/${first.id}/availability?date=${date}`,
        );
        assert.equal(response.status, 200);
        return (await response.json()).slots.some((slot) => slot.startsAt === startsAt);
      };
      const changeBooking = (
        action,
        id,
        authorization = `Bearer ${token}`,
        targetBusiness = business.id,
      ) =>
        globalThis.fetch(`${origin}/api/businesses/${targetBusiness}/bookings/${id}/${action}`, {
          method: 'PATCH',
          headers: authorization ? { Authorization: authorization } : {},
        });
      assert.equal(await isSlotAvailable(), false);
      const foreignBooking = await prisma.booking.create({
        data: {
          businessId: other.id,
          serviceId: foreign.id,
          specialistId: foreignSpecialist.id,
          startsAt: new Date(startsAt),
          endsAt: new Date(booking.endsAt),
        },
      });
      const pastBooking = await prisma.booking.create({
        data: {
          businessId: business.id,
          serviceId: service.id,
          specialistId: first.id,
          startsAt: new Date('2000-01-04T08:00:00Z'),
          endsAt: new Date('2000-01-04T08:30:00Z'),
        },
      });
      for (const action of ['approve', 'reject', 'cancel']) {
        assert.equal((await changeBooking(action, booking.id, null)).status, 401);
        assert.equal(
          (await changeBooking(action, booking.id, `Bearer ${token}`, other.id)).status,
          403,
        );
        assert.equal((await changeBooking(action, 'invalid')).status, 400);
        assert.equal((await changeBooking(action, foreignBooking.id)).status, 404);
        assert.equal((await changeBooking(action, pastBooking.id)).status, 404);
      }
      assert.equal(
        (await prisma.booking.findUniqueOrThrow({ where: { id: foreignBooking.id } })).cancelledAt,
        null,
      );
      assert.equal(await isSlotAvailable(), false);
      assert.equal((await changeBooking('cancel', booking.id)).status, 409);
      assert.equal((await changeBooking('approve', booking.id)).status, 204);
      const approved = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      assert.ok(approved.approvedAt);
      assert.equal(approved.cancelledAt, null);
      assert.equal(await isSlotAvailable(), false);
      await expectError(
        await changeBooking('reject', booking.id),
        409,
        'BOOKING_STATE_CONFLICT',
        'This action is unavailable for the current booking status.',
      );
      assert.equal((await changeBooking('cancel', booking.id)).status, 204);
      const after = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      assert.ok(after.cancelledAt);
      assert.deepEqual(after.approvedAt, approved.approvedAt);
      assert.equal((await changeBooking('cancel', booking.id)).status, 204);
      assert.deepEqual(
        (await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } })).cancelledAt,
        after.cancelledAt,
      );
      assert.equal(await isSlotAvailable(), true);
      const rebooked = await book(body);
      assert.equal(rebooked.status, 201);
      const { booking: pending } = await rebooked.json();
      assert.equal(await isSlotAvailable(), false);
      assert.equal((await changeBooking('reject', pending.id)).status, 204);
      const rejected = await prisma.booking.findUniqueOrThrow({ where: { id: pending.id } });
      assert.equal(rejected.approvedAt, null);
      assert.ok(rejected.cancelledAt);
      assert.equal((await changeBooking('approve', pending.id)).status, 409);
      assert.equal(await isSlotAvailable(), true);
      assert.equal((await book(body)).status, 201);

      const [approval, rejection] = await Promise.all([
        changeBooking('approve', adjacent.id),
        changeBooking('reject', adjacent.id),
      ]);
      assert.deepEqual([approval.status, rejection.status].sort(), [204, 409]);
      const reviewed = await prisma.booking.findUniqueOrThrow({ where: { id: adjacent.id } });
      assert.equal(Boolean(reviewed.approvedAt), approval.status === 204);
      assert.equal(Boolean(reviewed.cancelledAt), rejection.status === 204);

      const competing = await Promise.all([
        book({ ...body, startsAt: `${date}T09:00:00Z` }),
        book({ ...body, startsAt: `${date}T09:15:00Z` }),
      ]);
      const [winner, conflict] = competing[0].status === 201 ? competing : competing.reverse();
      assert.equal(winner.status, 201);
      await winner.json();
      assert.equal(conflict.status, 409);
      assert.equal((await conflict.json()).error.code, 'BOOKING_CONFLICT');
      assert.equal(
        await prisma.booking.count({
          where: { specialistId: first.id, startsAt: { gte: new Date(`${date}T09:00:00Z`) } },
        }),
        1,
      );

      const foldDate = '2099-10-25';
      await prisma.specialistWorkingPeriod.create({
        data: {
          businessId: business.id,
          specialistId: first.id,
          weekday: 7,
          startMinute: 60,
          endMinute: 240,
        },
      });
      for (const hour of ['00', '01']) {
        const utcStart = `${foldDate}T${hour}:30:00`;
        const response = await book({ ...body, date: foldDate, startsAt: `${utcStart}.000Z` });
        assert.equal(response.status, 201);
        assert.equal((await response.json()).booking.startsAt, `${utcStart}.000Z`);
      }
    });

    await t.test(
      'filters by business, assignment and active status, orders ties and selects public fields',
      async () => {
        for (const query of ['', '?isActive=false']) {
          const response = await request(
            business.id.toUpperCase(),
            service.id.toUpperCase(),
            query,
          );
          assert.equal(response.status, 200);
          assert.match(response.headers.get('content-type'), /application\/json/);
          assert.deepEqual(await response.json(), { specialists: [alex, first, second] });
        }
        const response = await request(other.id, foreign.id);
        assert.deepEqual(await response.json(), {
          specialists: [{ id: foreignSpecialist.id, name: foreignSpecialist.name }],
        });
      },
    );
    await t.test(
      'returns empty lists for no assignments or only inactive specialists',
      async () => {
        for (const id of [empty.id, inactiveOnly.id]) {
          const response = await request(business.id, id);
          assert.equal(response.status, 200);
          assert.deepEqual(await response.json(), { specialists: [] });
        }
      },
    );
    await t.test(
      'validates both UUIDs before lookups, with business UUID taking priority',
      async () => {
        for (const value of [
          'invalid',
          '10000000000040008000000000000001',
          '10000000-0000-4000-8000-00000000000z',
        ]) {
          await expectError(
            await request(value, value),
            400,
            'INVALID_BUSINESS_ID',
            'businessId must be a valid UUID.',
          );
          await expectError(
            await request(randomUUID(), value),
            400,
            'INVALID_SERVICE_ID',
            'serviceId must be a valid UUID.',
          );
        }
      },
    );
    await t.test(
      'distinguishes missing businesses from missing, inactive and foreign services',
      async () => {
        await expectError(
          await request(randomUUID()),
          404,
          'BUSINESS_NOT_FOUND',
          'Business not found.',
        );
        for (const id of [randomUUID(), inactive.id, foreign.id]) {
          await expectError(
            await request(business.id, id),
            404,
            'SERVICE_NOT_FOUND',
            'Service not found.',
          );
        }
      },
    );
    await t.test('deactivation hides a specialist without deleting assignments', async () => {
      await prisma.specialist.update({ where: { id: alex.id }, data: { isActive: false } });
      const response = await request();
      assert.deepEqual(await response.json(), { specialists: [first, second] });
      assert.equal(await prisma.specialistService.count({ where: { specialistId: alex.id } }), 1);
    });

    await t.test(
      'manages specialists within the business and preserves bookings on deactivation',
      async () => {
        const manage = (method, { id, target = business.id, body, authenticated = true } = {}) =>
          globalThis.fetch(
            `${origin}/api/businesses/${target}/manage/specialists${id ? `/${id}` : ''}`,
            {
              method,
              headers: {
                ...(authenticated && { Authorization: `Bearer ${token}` }),
                ...(body && { 'Content-Type': 'application/json' }),
              },
              body: body && JSON.stringify(body),
            },
          );

        for (const [method, options] of [
          ['GET', {}],
          ['POST', { body: { name: 'New specialist' } }],
          ['PATCH', { id: first.id, body: { isActive: false } }],
        ]) {
          assert.equal((await manage(method, { ...options, authenticated: false })).status, 401);
          assert.equal((await manage(method, { ...options, target: other.id })).status, 403);
        }

        const list = await manage('GET');
        assert.equal(list.status, 200);
        assert.equal(list.headers.get('cache-control'), 'no-store');
        assert.ok(
          (await list.json()).specialists.some(
            ({ id, isActive }) => id === disabled.id && !isActive,
          ),
        );
        for (const name of ['', '   ', 'x'.repeat(101), 'First\nLast', 42]) {
          assert.equal((await manage('POST', { body: { name } })).status, 400);
        }

        const created = await manage('POST', { body: { name: '  Test Specialist  ' } });
        assert.equal(created.status, 201);
        const { specialist } = await created.json();
        assert.deepEqual(specialist, {
          id: specialist.id,
          name: 'Test Specialist',
          isActive: true,
        });
        const specialistId = specialist.id;
        assert.equal(await prisma.specialistWorkingPeriod.count({ where: { specialistId } }), 0);
        assert.equal(await prisma.specialistService.count({ where: { specialistId } }), 0);
        for (const body of [
          { isActive: true },
          { isActive: 'false' },
          { name: 'Both', isActive: false },
        ]) {
          assert.equal((await manage('PATCH', { id: specialistId, body })).status, 400);
        }
        assert.equal((await manage('PATCH', { id: 'bad', body: { name: 'Updated' } })).status, 400);
        assert.equal(
          (await manage('PATCH', { id: foreignSpecialist.id, body: { name: 'Updated' } })).status,
          404,
        );

        const date = '2099-01-13';
        const weekday = ((new Date(date).getUTCDay() + 6) % 7) + 1;
        await prisma.specialistService.create({
          data: { businessId: business.id, serviceId: service.id, specialistId },
        });
        await prisma.specialistWorkingPeriod.create({
          data: {
            businessId: business.id,
            specialistId,
            weekday,
            startMinute: 540,
            endMinute: 660,
          },
        });
        const servicePath = `${origin}/api/businesses/${business.id}/services/${service.id}/specialists/${specialistId}`;
        const readAvailability = () => globalThis.fetch(`${servicePath}/availability?date=${date}`);
        const availability = await readAvailability();
        assert.equal(availability.status, 200);
        const { slots } = await availability.json();
        const book = (startsAt) =>
          globalThis.fetch(`${servicePath}/bookings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              date,
              startsAt,
              customerName: 'Sample Client',
              customerPhone: '+12025550123',
            }),
          });
        const booked = await book(slots[0].startsAt);
        assert.equal(booked.status, 201);
        const { booking } = await booked.json();
        const original = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });

        // Independent patches can complete in either order without overwriting each other.
        const updates = await Promise.all([
          manage('PATCH', { id: specialistId, body: { name: '  Updated Specialist  ' } }),
          manage('PATCH', { id: specialistId, body: { isActive: false } }),
        ]);
        assert.deepEqual(
          updates.map(({ status }) => status),
          [204, 204],
        );
        assert.equal(
          (await manage('PATCH', { id: specialistId, body: { isActive: false } })).status,
          204,
        );
        const updatedList = await (await manage('GET')).json();
        assert.deepEqual(
          updatedList.specialists.find(({ id }) => id === specialistId),
          {
            id: specialistId,
            name: 'Updated Specialist',
            isActive: false,
          },
        );
        assert.deepEqual((await (await request()).json()).specialists, [first, second]);
        assert.equal((await readAvailability()).status, 404);
        assert.equal((await book(slots.at(-1).startsAt)).status, 404);
        assert.equal(await prisma.specialistWorkingPeriod.count({ where: { specialistId } }), 1);
        assert.equal(await prisma.specialistService.count({ where: { specialistId } }), 1);
        assert.deepEqual(
          await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
          original,
        );
      },
    );

    await t.test(
      'service edits change future booking duration and preserve existing bookings',
      async () => {
        const editable = await makeService(business.id, 'Consultation');
        await prisma.specialistService.create({
          data: { businessId: business.id, serviceId: editable.id, specialistId: first.id },
        });
        const date = '2099-01-13';
        const servicePath = `${origin}/api/businesses/${business.id}/services/${editable.id}/specialists/${first.id}`;
        const jsonHeaders = { 'Content-Type': 'application/json' };
        const headers = { ...jsonHeaders, Authorization: `Bearer ${token}` };
        const update = { name: '  Extended consultation  ', durationMinutes: 45, isActive: true };
        const edit = (
          data = update,
          credentials = headers,
          id = editable.id,
          target = business.id,
        ) =>
          globalThis.fetch(`${origin}/api/businesses/${target}/manage/services/${id}`, {
            method: 'PUT',
            headers: credentials,
            body: JSON.stringify(data),
          });
        const book = (time) =>
          globalThis.fetch(`${servicePath}/bookings`, {
            method: 'POST',
            headers: jsonHeaders,
            body: JSON.stringify({
              date,
              startsAt: `${date}T${time}:00Z`,
              customerName: 'Example Customer',
              customerPhone: '+12025550123',
            }),
          });

        const firstResponse = await book('08:00');
        assert.equal(firstResponse.status, 201);
        const { booking: original } = await firstResponse.json();
        assert.equal(original.endsAt, `${date}T08:30:00.000Z`);
        const storedOriginal = await prisma.booking.findUniqueOrThrow({
          where: { id: original.id },
        });
        assert.equal((await edit(update, jsonHeaders)).status, 401);
        assert.equal((await edit(update, headers, foreign.id, other.id)).status, 403);
        assert.equal((await edit(update, headers, foreign.id)).status, 404);
        assert.equal((await edit(update, headers, 'invalid')).status, 400);
        for (const input of [
          { ...update, name: '  ' },
          { ...update, durationMinutes: 0 },
          { ...update, durationMinutes: 1.5 },
          { ...update, durationMinutes: 2_147_483_648 },
          { ...update, isActive: 'false' },
        ]) {
          assert.equal((await edit(input)).status, 400);
        }
        assert.deepEqual(
          await prisma.service.findUniqueOrThrow({ where: { id: editable.id } }),
          editable,
        );
        assert.equal((await edit()).status, 204);

        const availability = await globalThis.fetch(`${servicePath}/availability?date=${date}`);
        assert.equal(availability.status, 200);
        const { slots } = await availability.json();
        assert(
          slots.some(
            (slot) => slot.startsAt === `${date}T08:30:00Z` && slot.endsAt === `${date}T09:15:00Z`,
          ),
        );
        assert(!slots.some((slot) => slot.startsAt === `${date}T10:30:00Z`));

        const nextResponse = await book('08:30');
        assert.equal(nextResponse.status, 201);
        const { booking: next } = await nextResponse.json();
        assert.equal(next.endsAt, `${date}T09:15:00.000Z`);
        const catalogue = `${origin}/api/businesses/${business.id}/services`;
        const readPublicService = async () =>
          (await (await globalThis.fetch(catalogue)).json()).services.find(
            ({ id }) => id === editable.id,
          );
        assert.deepEqual(await readPublicService(), {
          id: editable.id,
          name: 'Extended consultation',
          durationMinutes: 45,
        });
        assert.equal((await edit({ ...update, isActive: false })).status, 204);
        assert.equal(await readPublicService(), undefined);
        assert.equal((await book('09:15')).status, 404);

        assert.deepEqual(
          await prisma.booking.findUniqueOrThrow({ where: { id: original.id } }),
          storedOriginal,
        );
        assert.equal(
          (await prisma.booking.findUniqueOrThrow({ where: { id: next.id } })).endsAt.toISOString(),
          next.endsAt,
        );
      },
    );
    await t.test(
      'businesses can create a service that guests can book with assigned specialists',
      async () => {
        const jsonHeaders = { 'Content-Type': 'application/json' };
        const headers = { ...jsonHeaders, Authorization: `Bearer ${token}` };
        const newService = {
          name: '  Styling consultation  ',
          durationMinutes: 45,
          specialistIds: [second.id.toUpperCase(), first.id],
        };
        const create = (data = newService, credentials = headers, target = business.id) =>
          globalThis.fetch(`${origin}/api/businesses/${target}/manage/services`, {
            method: 'POST',
            headers: credentials,
            body: JSON.stringify(data),
          });
        const before = await prisma.service.count();
        assert.equal((await create(newService, jsonHeaders)).status, 401);
        assert.equal((await create(newService, headers, other.id)).status, 403);
        for (const data of [
          { ...newService, name: ' ' },
          { ...newService, durationMinutes: -1 },
          { ...newService, specialistIds: [] },
          { ...newService, specialistIds: ['invalid'] },
          { ...newService, specialistIds: [first.id, first.id.toUpperCase()] },
        ]) {
          assert.equal((await create(data)).status, 400);
        }
        for (const unavailable of [disabled.id, foreignSpecialist.id, randomUUID()]) {
          assert.equal(
            (await create({ ...newService, specialistIds: [first.id, unavailable] })).status,
            404,
          );
        }
        assert.equal(await prisma.service.count(), before);

        const created = await create();
        assert.equal(created.status, 201);
        const {
          service: { id },
        } = await created.json();
        const publicServices = await globalThis.fetch(
          `${origin}/api/businesses/${business.id}/services`,
        );
        assert.equal(publicServices.status, 200);
        assert.deepEqual(
          (await publicServices.json()).services.find((item) => item.id === id),
          {
            id,
            name: 'Styling consultation',
            durationMinutes: 45,
          },
        );
        const assigned = await request(business.id, id);
        assert.equal(assigned.status, 200);
        assert.deepEqual(await assigned.json(), { specialists: [first, second] });

        await prisma.specialistWorkingPeriod.create({
          data: {
            businessId: business.id,
            specialistId: second.id,
            weekday: 4,
            startMinute: 540,
            endMinute: 660,
          },
        });
        const date = '2099-01-08';
        const availability = await request(
          business.id,
          id,
          `/${second.id}/availability?date=${date}`,
        );
        assert.equal(availability.status, 200);
        const { slots } = await availability.json();
        assert.deepEqual(slots[0], { startsAt: `${date}T08:00:00Z`, endsAt: `${date}T08:45:00Z` });

        const book = (specialistId) =>
          globalThis.fetch(
            `${origin}/api/businesses/${business.id}/services/${id}/specialists/${specialistId}/bookings`,
            {
              method: 'POST',
              headers: jsonHeaders,
              body: JSON.stringify({
                date,
                startsAt: slots[0].startsAt,
                customerName: 'Example Guest',
                customerPhone: '+12025550123',
              }),
            },
          );
        assert.equal((await book(unassigned.id)).status, 404);
        const booked = await book(second.id);
        assert.equal(booked.status, 201);
        const { booking } = await booked.json();
        assert.equal(booking.serviceId, id);
        assert.equal(booking.specialistId, second.id);
        assert.equal(booking.endsAt, `${date}T08:45:00.000Z`);
      },
    );

    await t.test('service assignments can be replaced without changing bookings', async () => {
      const editable = await makeService(business.id, 'Assignment edit');
      const assignmentKey = { businessId: business.id, serviceId: editable.id };
      await prisma.specialistService.createMany({
        data: [first.id, disabled.id].map((specialistId) => ({ ...assignmentKey, specialistId })),
      });
      const assignmentIds = async () =>
        (await prisma.specialistService.findMany({ where: assignmentKey }))
          .map(({ specialistId }) => specialistId)
          .sort();
      const update = { name: 'Updated assignments', durationMinutes: 45, isActive: true };
      const edit = (data) =>
        globalThis.fetch(`${origin}/api/businesses/${business.id}/manage/services/${editable.id}`, {
          method: 'PUT',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
      const book = (specialistId, date) =>
        globalThis.fetch(
          `${origin}/api/businesses/${business.id}/services/${editable.id}/specialists/${specialistId}/bookings`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              date,
              startsAt: `${date}T08:00:00Z`,
              customerName: 'Example Guest',
              customerPhone: '+12025550123',
            }),
          },
        );

      const booked = await book(first.id, '2099-01-20');
      assert.equal(booked.status, 201);
      const { booking } = await booked.json();
      const bookingWhere = { id: booking.id };
      const originalBooking = await prisma.booking.findUniqueOrThrow({ where: bookingWhere });

      for (const specialistIds of [null, ['invalid'], [disabled.id, disabled.id.toUpperCase()]]) {
        assert.equal((await edit({ ...update, specialistIds })).status, 400);
      }
      for (const id of [alex.id, foreignSpecialist.id, randomUUID()]) {
        await expectError(
          await edit({ ...update, specialistIds: [second.id, id] }),
          404,
          'SPECIALIST_NOT_FOUND',
          'One or more selected specialists are unavailable.',
        );
      }
      assert.deepEqual(await assignmentIds(), [first.id, disabled.id].sort());
      assert.deepEqual(
        await prisma.service.findUniqueOrThrow({ where: { id: editable.id } }),
        editable,
      );

      assert.equal(
        (await edit({ ...update, specialistIds: [second.id, disabled.id] })).status,
        204,
      );
      assert.deepEqual(await assignmentIds(), [second.id, disabled.id].sort());
      assert.deepEqual(await (await request(business.id, editable.id)).json(), {
        specialists: [second],
      });
      assert.equal((await book(first.id, '2099-01-27')).status, 404);
      assert.equal((await book(second.id, '2099-01-15')).status, 201);

      assert.equal((await edit({ ...update, specialistIds: [] })).status, 204);
      assert.deepEqual(await assignmentIds(), []);
      assert.deepEqual(await (await request(business.id, editable.id)).json(), {
        specialists: [],
      });
      assert.deepEqual(
        await prisma.booking.findUniqueOrThrow({ where: bookingWhere }),
        originalBooking,
      );

      const concurrent = await Promise.all([
        edit({ ...update, name: 'First assignment', specialistIds: [first.id] }),
        edit({ ...update, name: 'Second assignment', specialistIds: [second.id] }),
      ]);
      assert.deepEqual(
        concurrent.map(({ status }) => status),
        [204, 204],
      );
      const saved = await prisma.service.findUniqueOrThrow({ where: { id: editable.id } });
      assert.deepEqual(await assignmentIds(), [
        saved.name === 'First assignment' ? first.id : second.id,
      ]);
    });

    await t.test('staff create confirmed bookings using the same slots as guests', async () => {
      const { id: specialistId } = await prisma.specialist.create({
        data: { businessId: business.id, name: 'Manual booking specialist' },
      });
      await prisma.specialistService.create({
        data: { businessId: business.id, serviceId: service.id, specialistId },
      });
      await prisma.specialistWorkingPeriod.create({
        data: {
          businessId: business.id,
          specialistId,
          weekday: 2,
          startMinute: 540,
          endMinute: 720,
        },
      });
      const date = '2099-01-06';
      const payload = {
        serviceId: service.id,
        specialistId,
        date,
        startsAt: `${date}T08:00:00Z`,
        customerName: '  Sample Client  ',
        customerPhone: '+1 (202) 555-0123',
      };
      const requestBooking = (path, body, authorization) =>
        globalThis.fetch(`${origin}/api/businesses/${path}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(authorization && { Authorization: authorization }),
          },
          body: JSON.stringify(body),
        });
      const manage = (body = payload, target = business.id) =>
        requestBooking(`${target}/bookings`, body, `Bearer ${token}`);
      const guest = (body) =>
        requestBooking(
          `${business.id}/services/${service.id}/specialists/${specialistId}/bookings`,
          body,
        );
      assert.equal((await requestBooking(`${business.id}/bookings`, payload)).status, 401);
      assert.equal((await manage(payload, other.id)).status, 403);
      assert.equal((await manage({ ...payload, customerPhone: 'invalid' })).status, 400);
      assert.equal((await manage({ ...payload, serviceId: foreign.id })).status, 404);
      assert.equal((await manage({ ...payload, specialistId: foreignSpecialist.id })).status, 404);
      assert.equal((await manage({ ...payload, specialistId: disabled.id })).status, 404);
      assert.equal(
        (await manage({ ...payload, date: '2000-01-04', startsAt: '2000-01-04T08:00:00Z' })).status,
        409,
      );
      assert.equal((await manage({ ...payload, startsAt: `${date}T11:00:00Z` })).status, 409);

      const before = Date.now();
      const manual = await manage({
        ...payload,
        customerId: randomUUID(),
        approvedAt: null,
        businessId: other.id,
      });
      assert.equal(manual.status, 201);
      const { booking } = await manual.json();
      const saved = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
      assert.equal(saved.businessId, business.id);
      assert.equal(saved.customerId, null);
      assert.ok(saved.approvedAt?.getTime() >= before && saved.approvedAt.getTime() <= Date.now());
      assert.equal(saved.cancelledAt, null);
      assert.equal(saved.customerName, 'Sample Client');
      assert.equal(saved.customerPhone, '+12025550123');
      assert.equal(await (await manage()).status, 409);

      const publicResult = await guest({
        ...payload,
        startsAt: `${date}T08:30:00Z`,
        approvedAt: new Date().toISOString(),
      });
      assert.equal(publicResult.status, 201);
      const { booking: publicBooking } = await publicResult.json();
      assert.equal(
        (await prisma.booking.findUniqueOrThrow({ where: { id: publicBooking.id } })).approvedAt,
        null,
      );
      const confirmed = await globalThis.fetch(
        `${origin}/api/businesses/${business.id}/bookings?bookingStatus=confirmed&specialistId=${specialistId}`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      assert.equal(confirmed.status, 200);
      assert.deepEqual(
        (await confirmed.json()).bookings.map(({ id }) => id),
        [booking.id],
      );

      const contestedSlot = { ...payload, startsAt: `${date}T09:00:00Z` };
      const concurrent = await Promise.all([manage(contestedSlot), guest(contestedSlot)]);
      assert.deepEqual(concurrent.map(({ status }) => status).sort(), [201, 409]);
      assert.equal(
        await prisma.booking.count({
          where: { specialistId, startsAt: new Date(contestedSlot.startsAt) },
        }),
        1,
      );

      const path = `${origin}/api/businesses/${business.id}/bookings/${booking.id}/reschedule`;
      const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
      const move = (startsAt, expectedStartsAt = booking.startsAt) =>
        globalThis.fetch(path, {
          method: 'PATCH',
          headers,
          body: JSON.stringify({ date, startsAt, expectedStartsAt }),
        });
      assert.equal((await globalThis.fetch(`${path}?date=${date}`)).status, 401);
      assert.equal(
        (
          await globalThis.fetch(path.replace(booking.id, publicBooking.id) + `?date=${date}`, {
            headers,
          })
        ).status,
        409,
      );
      const freeTime = `${date}T10:00:00.000Z`;
      await prisma.service.update({ where: { id: service.id }, data: { durationMinutes: 45 } });
      const times = await globalThis.fetch(`${path}?date=${date}`, { headers });
      assert.equal(times.status, 200);
      const { slots } = await times.json();
      assert.ok(
        slots.some(
          (slot) =>
            Date.parse(slot.startsAt) === Date.parse(freeTime) &&
            Date.parse(slot.endsAt) - Date.parse(slot.startsAt) === 30 * 60_000,
        ),
      );
      assert.equal((await move(publicBooking.startsAt)).status, 409);
      assert.equal(
        await moveBusinessBooking(prisma, business.id, booking.id, saved.startsAt, {
          startsAt: publicBooking.startsAt,
          endsAt: publicBooking.endsAt,
        }),
        'BOOKING_CONFLICT',
      );
      assert.deepEqual(
        await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }),
        saved,
      );

      assert.equal((await move(freeTime)).status, 204);
      assert.deepEqual(await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } }), {
        ...saved,
        startsAt: new Date(freeTime),
        endsAt: new Date(`${date}T10:30:00Z`),
      });
      assert.equal((await move(`${date}T10:15:00Z`)).status, 409);
      const moves = await Promise.all([
        move(`${date}T10:15:00Z`, freeTime),
        move(`${date}T10:30:00Z`, freeTime),
      ]);
      assert.deepEqual(moves.map(({ status }) => status).sort(), [204, 409]);
    });

    await t.test(
      'database failures stay generic and UUID validation needs no database query',
      async (context) => {
        const log = context.mock.method(console, 'error', () => {});
        await pool.query('DROP TABLE specialist_services');
        await expectError(
          await request(business.id, 'invalid'),
          400,
          'INVALID_SERVICE_ID',
          'serviceId must be a valid UUID.',
        );
        await expectError(
          await request('invalid'),
          400,
          'INVALID_BUSINESS_ID',
          'businessId must be a valid UUID.',
        );
        assert.equal(log.mock.calls.length, 0);
        await expectError(
          await request(),
          500,
          'INTERNAL_SERVER_ERROR',
          'An unexpected error occurred.',
        );
        assert.deepEqual(
          log.mock.calls.map((call) => call.arguments),
          [['Unhandled request error.']],
        );
      },
    );
  } finally {
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    );
    try {
      await prisma.$disconnect();
    } finally {
      await pool.end();
      try {
        await admin.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      } finally {
        await admin.end();
      }
    }
  }
});
