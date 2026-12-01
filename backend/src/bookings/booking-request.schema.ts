import { ApiErrorCode } from '../enums/api-error-code.enum.js';
import { parseLocalDate } from '../validation/local-date.js';
import { parseUtcInstant } from '../validation/utc-instant.js';
import { parseCustomerName, parseCustomerPhone } from './booking-contact.js';

export function parseBookingDetails(body: unknown) {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return {
      error: { code: ApiErrorCode.InvalidBookingBody, message: 'Expected a JSON object.' },
    } as const;
  }
  const date = parseLocalDate('date' in body ? body.date : undefined);
  if (!date) {
    return {
      error: {
        code: ApiErrorCode.InvalidDate,
        message: 'date must be a valid YYYY-MM-DD date.',
      },
    } as const;
  }
  const startsAt = parseUtcInstant('startsAt' in body ? body.startsAt : undefined);
  if (!startsAt) {
    return {
      error: {
        code: ApiErrorCode.InvalidStartsAt,
        message: 'startsAt must be a UTC timestamp ending in Z.',
      },
    } as const;
  }

  const customerName = parseCustomerName('customerName' in body ? body.customerName : undefined);
  if (!customerName) {
    return {
      error: {
        code: ApiErrorCode.InvalidCustomerName,
        message:
          'customerName must contain 1 to 100 characters, including a letter and no numbers or control characters.',
      },
    } as const;
  }
  const customerPhone = parseCustomerPhone(
    'customerPhone' in body ? body.customerPhone : undefined,
  );
  if (!customerPhone) {
    return {
      error: {
        code: ApiErrorCode.InvalidCustomerPhone,
        message: 'customerPhone must contain 7 to 15 digits with an optional leading plus.',
      },
    } as const;
  }

  return { details: { date, startsAt, customerName, customerPhone } } as const;
}
