import { promisify } from 'util';
import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'crypto';
import jwt from 'jsonwebtoken';

const scrypt = promisify(scryptCallback);
export const SESSION_COOKIE = 'flysmart_session';

function authSecret() {
  return process.env.JWT_SECRET || process.env.AUTH_SECRET;
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64);
  return `${salt}:${Buffer.from(derived).toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const derived = await scrypt(password, salt, 64);
  const expectedBuffer = Buffer.from(expected, 'hex');
  return expectedBuffer.length === derived.length && timingSafeEqual(expectedBuffer, derived);
}

export function sessionToken(user) {
  const secret = authSecret();
  if (!secret) throw new Error('A autenticação não está configurada.');
  return jwt.sign({ sub: user.id, email: user.email }, secret, { expiresIn: '14d' });
}

export function sessionFromToken(token) {
  const secret = authSecret();
  if (!token || !secret) return null;
  try { return jwt.verify(token, secret); } catch { return null; }
}

export function publicUser(user) {
  return { id: user.id, firstName: user.first_name, lastName: user.last_name, email: user.email, phone: user.phone || '', gender: user.gender || '' };
}

export function isBookingAdmin(session) {
  const addresses = (process.env.FLIGHT_BOOKING_ADMIN_EMAILS || '').toLowerCase().split(',').map((email) => email.trim()).filter(Boolean);
  return Boolean(session?.sub && session.email && addresses.includes(session.email.toLowerCase()));
}
