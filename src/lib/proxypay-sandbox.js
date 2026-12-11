import { createHmac, timingSafeEqual } from 'node:crypto';

const endpoint = 'https://api.sandbox.proxypay.co.ao';

export function sandboxConfig() {
  const { PROXYPAY_SANDBOX_ENABLED, PROXYPAY_SANDBOX_API_KEY, PROXYPAY_SANDBOX_ENTITY, PROXYPAY_SANDBOX_KZ_PER_EUR, DUFFEL_ACCESS_TOKEN } = process.env;
  const exchangeRate = Number(PROXYPAY_SANDBOX_KZ_PER_EUR);
  if (!/^(true|1)$/i.test(PROXYPAY_SANDBOX_ENABLED ?? '') || !DUFFEL_ACCESS_TOKEN?.startsWith('duffel_test_') ||
    !PROXYPAY_SANDBOX_API_KEY?.trim() || !/^\d{5}$/.test(PROXYPAY_SANDBOX_ENTITY ?? '') || !Number.isFinite(exchangeRate) || exchangeRate <= 0) return null;
  return { key: PROXYPAY_SANDBOX_API_KEY, entity: PROXYPAY_SANDBOX_ENTITY, exchangeRate };
}

function minorUnits(amount) {
  const match = /^([0-9]{1,8})(?:\.([0-9]{1,2}))?$/.exec(String(amount));
  return match ? Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0')) : null;
}

export function amountInKwanza(amount, currency, exchangeRate) {
  const units = minorUnits(amount);
  if (!units || !['AOA', 'EUR'].includes(currency)) return null;
  const total = currency === 'EUR' ? Math.round(units * exchangeRate) : units;
  return total > 0 && total <= 9_999_999_999 ? (total / 100).toFixed(2) : null;
}

async function send(key, path, method, body) {
  const response = await fetch(`${endpoint}${path}`, {
    method,
    headers: { Accept: 'application/vnd.proxypay.v2+json', Authorization: `Token ${key}`, 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) throw new Error(`ProxyPay Sandbox HTTP ${response.status}`);
  return response;
}

export async function allocateReference(key) {
  const result = await (await send(key, '/reference_ids', 'POST')).json();
  if (!Number.isSafeInteger(result) || result < 1 || result > 999_999_999) throw new Error('Referência de teste inválida.');
  return result;
}

export async function registerReference(key, { reference, amount, expiresAt, bookingId }) {
  const response = await send(key, `/references/${reference}`, 'PUT', {
    amount,
    end_datetime: expiresAt.toISOString(),
    custom_fields: { booking_id: bookingId, callback_url: 'https://flysmarnvo.demo.ao/api/payments/proxypay' },
  });
  if (response.status !== 204) throw new Error('A referência de teste não foi confirmada.');
}

export function parsePayment(bytes, signature, key) {
  if (!signature || !/^[a-f0-9]{64}$/.test(signature)) return null;
  const expected = createHmac('sha256', key).update(bytes).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature, 'hex'))) return null;
  try {
    const { id, entity_id: entity, reference_id: reference, amount, datetime } = JSON.parse(Buffer.from(bytes).toString('utf8'));
    const paidAt = Date.parse(datetime);
    const value = minorUnits(amount);
    if (!Number.isSafeInteger(id) || id < 1 || !Number.isSafeInteger(reference) || reference < 1 || !Number.isInteger(entity) || !value || !Number.isFinite(paidAt)) return null;
    return { id: String(id), entity: String(entity), reference, amount: (value / 100).toFixed(2), paidAt };
  } catch {
    return null;
  }
}
