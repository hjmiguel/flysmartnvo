import { DuffelError, duffelRequest } from './duffel';

export const testOrdersEnabled = () => process.env.DUFFEL_ACCESS_TOKEN?.startsWith('duffel_test_') === true;
export const STANDARD_HOLD_HOURS = 2;
export const EXTENDED_HOLD_HOURS = 40;
export const EXTENSION_AMOUNT = '30000.00';

export function holdDeadlines(order, now = Date.now()) {
  const supplierDeadline = Date.parse(order.payment_status?.payment_required_by);
  if (!Number.isFinite(supplierDeadline) || supplierDeadline <= now) {
    throw new DuffelError('A companhia não confirmou um prazo para esta reserva.', 409);
  }

  const expiresAt = new Date(Math.min(supplierDeadline, now + STANDARD_HOLD_HOURS * 3_600_000));
  const guarantee = Date.parse(order.payment_status?.price_guaranteed_expires_at);
  const priceExpiresAt = guarantee > now ? new Date(Math.min(expiresAt.getTime(), guarantee)) : null;
  const extended = now + EXTENDED_HOLD_HOURS * 3_600_000;
  const extensionUntil = supplierDeadline >= extended && guarantee >= extended ? new Date(extended) : null;
  return { expiresAt, priceExpiresAt, extensionUntil };
}

export async function holdFlight(offer, travellers, contact, bookingId) {
  if (!testOrdersEnabled() || offer.live_mode !== false) {
    throw new DuffelError('A pré-reserva está disponível no ambiente de teste.', 409);
  }
  if (offer.payment_requirements?.requires_instant_payment !== false) {
    throw new DuffelError('Esta oferta exige pagamento imediato. Escolha outra oferta para pré-reservar.', 409);
  }

  const passengers = offer.passengers.map(({ id }) => {
    const traveller = travellers.find((item) => item.id === id);
    const gender = { MALE: 'm', FEMAIL: 'f', FEMALE: 'f', m: 'm', f: 'f' }[traveller?.gender];
    const bornOn = traveller?.dateOfBirth;
    if (!gender || !/^\d{4}-\d{2}-\d{2}$/.test(bornOn || '') || !traveller.name?.firstName?.trim() || !traveller.name?.lastName?.trim()) {
      throw new DuffelError('Verifique a data de nascimento e os dados de todos os viajantes.', 400);
    }
    return {
      id, gender, born_on: bornOn, title: gender === 'm' ? 'mr' : 'ms',
      given_name: traveller.name.firstName.trim(), family_name: traveller.name.lastName.trim(),
      email: contact.email, phone_number: contact.phone,
    };
  });

  const result = await duffelRequest('/air/orders', {
    method: 'POST',
    signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({ data: { type: 'hold', selected_offers: [offer.id], passengers, metadata: { booking_id: bookingId } } }),
  });
  if (!/^ord_[A-Za-z0-9]+$/.test(result.data?.id || '')) throw new DuffelError('A reserva ficou em revisão.', 502);
  return result.data;
}
