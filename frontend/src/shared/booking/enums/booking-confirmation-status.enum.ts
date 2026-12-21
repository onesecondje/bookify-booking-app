export enum BookingConfirmationStatus {
  SessionChanged = 'session-changed',
  Idle = 'idle',
  Submitted = 'submitted',
  Conflict = 'conflict',
  RateLimited = 'rate-limited',
  InvalidContact = 'invalid-contact',
  Unavailable = 'unavailable',
}
