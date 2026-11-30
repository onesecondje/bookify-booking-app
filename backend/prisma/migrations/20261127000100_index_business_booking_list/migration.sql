CREATE INDEX CONCURRENTLY "bookings_business_start_id_idx"
ON "bookings"("business_id", "starts_at", "id");
