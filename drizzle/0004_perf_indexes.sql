-- Read indexes for the booking, calendar and review queries (applied to production on 2026-12-31).
CREATE INDEX IF NOT EXISTS bookings_user ON bookings(user_id, created_at);
CREATE INDEX IF NOT EXISTS bookings_email ON bookings(lower(email), created_at);
CREATE INDEX IF NOT EXISTS bookings_property_status ON bookings(property_id, status);
CREATE INDEX IF NOT EXISTS bookings_status ON bookings(status);
CREATE INDEX IF NOT EXISTS booking_holds_expires ON booking_holds(expires_at);
CREATE INDEX IF NOT EXISTS nights_booking ON nights(booking_id);
CREATE INDEX IF NOT EXISTS reviews_property ON reviews(property_id);
