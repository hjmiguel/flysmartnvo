ALTER TABLE flight_booking_drafts
  ADD COLUMN customer_id CHAR(36) NULL AFTER id,
  ADD INDEX idx_flight_booking_drafts_customer_created (customer_id, created_at);
