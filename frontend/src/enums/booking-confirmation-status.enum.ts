export enum BookingConfirmationStatus {
  Idle = 'idle',
  Submitted = 'submitted',
  Conflict = 'conflict',
  RateLimited = 'rate-limited',
  InvalidContact = 'invalid-contact',
  Unavailable = 'unavailable',
}
