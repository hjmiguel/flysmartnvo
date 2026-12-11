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
    customer_id CHAR(36) NULL,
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
    INDEX idx_flight_booking_drafts_customer_created (customer_id, created_at),
    INDEX idx_flight_booking_drafts_offer_id (offer_id)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  const [columns] = await db.query("SHOW COLUMNS FROM flight_booking_drafts LIKE 'customer_id'");
  if (!columns.length) {
    await db.query('ALTER TABLE flight_booking_drafts ADD COLUMN customer_id CHAR(36) NULL AFTER id, ADD INDEX idx_flight_booking_drafts_customer_created (customer_id, created_at)');
  }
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

export async function ensureSandboxPaymentSchema(db = database()) {
  await db.query(`CREATE TABLE IF NOT EXISTS flight_sandbox_payments (
    booking_id CHAR(36) NOT NULL PRIMARY KEY,
    entity CHAR(5) NOT NULL,
    reference_id INT UNSIGNED NULL UNIQUE,
    amount DECIMAL(10,2) NOT NULL,
    expires_at DATETIME(3) NOT NULL,
    payment_event_id VARCHAR(32) NULL UNIQUE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
  return db;
}

export async function ensureFlightOrderSchema(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS flight_orders (
    booking_id CHAR(36) NOT NULL PRIMARY KEY,
    duffel_id VARCHAR(64) NULL UNIQUE,
    booking_reference VARCHAR(32) NULL,
    expires_at DATETIME(3) NULL,
    price_expires_at DATETIME(3) NULL,
    extension_until DATETIME(3) NULL,
    documents JSON NULL
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}

export async function ensureHoldExtensionSchema(db) {
  await db.query(`CREATE TABLE IF NOT EXISTS flight_hold_extensions (
    booking_id CHAR(36) NOT NULL PRIMARY KEY,
    reference_id INT UNSIGNED NULL UNIQUE,
    entity CHAR(5) NOT NULL,
    expires_at DATETIME(3) NOT NULL,
    registered BOOLEAN NOT NULL DEFAULT FALSE,
    payment_event_id VARCHAR(32) NULL UNIQUE,
    status VARCHAR(16) NOT NULL DEFAULT 'pending'
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`);
}
