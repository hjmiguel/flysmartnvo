CREATE TABLE IF NOT EXISTS flight_booking_drafts (
  id CHAR(36) NOT NULL PRIMARY KEY,
  offer_id VARCHAR(64) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'pending_contact',
  currency CHAR(3) NOT NULL,
  total_amount DECIMAL(12,2) NOT NULL,
  itinerary JSON NOT NULL,
  passengers JSON NOT NULL,
  contact JSON NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_flight_booking_drafts_status_created (status, created_at),
  INDEX idx_flight_booking_drafts_offer_id (offer_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
