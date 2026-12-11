import mysql from 'mysql2/promise';

const globalForDb = globalThis;

export function database() {
  if (!process.env.DATABASE_URL) throw new Error('A base de dados não está configurada.');
  if (!globalForDb.flySmartDb) {
    globalForDb.flySmartDb = mysql.createPool(process.env.DATABASE_URL);
  }
  return globalForDb.flySmartDb;
}

export async function ensureBookingDraftSchema() {
  const db = database();
  await db.query(`CREATE TABLE IF NOT EXISTS flight_booking_drafts (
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
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  return db;
}

export async function ensureUserSchema() {
  const db = database();
  await db.query(`CREATE TABLE IF NOT EXISTS flysmart_users (
    id CHAR(36) NOT NULL PRIMARY KEY,
    first_name VARCHAR(80) NOT NULL,
    last_name VARCHAR(80) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    phone VARCHAR(32) NULL,
    gender VARCHAR(16) NULL,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  return db;
}
