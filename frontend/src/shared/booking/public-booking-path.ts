export function publicBookingPath(businessId?: string) {
  return businessId ? `/book/${businessId}` : '/';
}
