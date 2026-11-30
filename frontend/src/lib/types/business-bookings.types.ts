export type BusinessBooking = {
  id: string;
  startsAt: string;
  endsAt: string;
  approvedAt: string | null;
  cancelledAt: string | null;
  customerName: string | null;
  customerPhone: string | null;
  service: { id: string; name: string };
  specialist: { id: string; name: string };
};

export type BusinessBookingAction = 'approve' | 'reject' | 'cancel';

export type BusinessBookingsPage = {
  bookings: BusinessBooking[];
  nextCursor: string | null;
};
