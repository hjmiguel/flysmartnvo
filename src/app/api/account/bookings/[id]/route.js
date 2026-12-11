import { NextResponse } from 'next/server';
import { sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureBookingDraftSchema, ensureFlightOrderSchema, ensureHoldExtensionSchema, ensureSandboxPaymentSchema } from '@/lib/db';

import { EXTENSION_AMOUNT } from '@/lib/flight-orders';
import { sandboxConfig } from '@/lib/proxypay-sandbox';

import { bookingFareConditions } from '@/lib/booking-fare';

export const runtime = 'nodejs';

export async function GET(request, { params }) {
  try {
    const session = sessionFromToken(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session?.sub) return NextResponse.json({ error: 'Inicie sessão para consultar a reserva.' }, { status: 401 });
    const { id } = await params;
    const db = await ensureBookingDraftSchema();
    const [rows] = await db.execute('SELECT id, offer_id, status, currency, total_amount, itinerary, passengers, contact, created_at, updated_at FROM flight_booking_drafts WHERE id = ? AND customer_id = ? LIMIT 1', [id, session.sub]);
    const row = rows[0];
    if (!row) return NextResponse.json({ error: 'Pedido de reserva não encontrado.' }, { status: 404 });
    await ensureFlightOrderSchema(db);
    const [[hold]] = await db.execute('SELECT duffel_id, booking_reference, expires_at, price_expires_at, extension_until, documents FROM flight_orders WHERE booking_id = ?', [row.id]);
    let extension = null;
    const canExtend = Boolean(sandboxConfig() && hold?.extension_until > hold?.expires_at &&
      hold.expires_at > new Date(Date.now() + 120_000) &&
      ['financing_pending', 'awaiting_sandbox_payment', 'sandbox_reference_pending'].includes(row.status));
    if (hold?.extension_until) {
      await ensureHoldExtensionSchema(db);
      const [[fee]] = await db.execute('SELECT entity, reference_id, expires_at, status, registered FROM flight_hold_extensions WHERE booking_id = ?', [row.id]);
      if (fee) extension = {
        status: fee.status, amount: EXTENSION_AMOUNT, expiresAt: fee.expires_at,
        reference: fee.registered && fee.reference_id ? String(fee.reference_id).padStart(9, '0') : null,
        entity: fee.entity,
      };
    }
    const finalStatus = ['ticketing_pending', 'ticketing_review', 'ticket_issued'].includes(row.status);
    let reference;
    if (row.status.startsWith('sandbox_') || row.status === 'awaiting_sandbox_payment' || finalStatus) {
      await ensureSandboxPaymentSchema(db);
      [[reference]] = await db.execute('SELECT entity, reference_id, amount, expires_at, payment_event_id FROM flight_sandbox_payments WHERE booking_id = ?', [row.id]);
    }
    const payment = row.status === 'awaiting_sandbox_payment' && reference?.reference_id ? {
      entity: reference.entity,
      reference: String(reference.reference_id).padStart(9, '0'),
      amount: reference.amount,
      expiresAt: reference.expires_at.toISOString(),
    } : null;
    const paymentMethod = row.status.startsWith('financing_') || (finalStatus && !reference) ? 'financing'
      : reference || row.status.startsWith('sandbox_') || row.status === 'awaiting_sandbox_payment' ? 'multicaixa' : null;
    const paymentConfirmed = row.status === 'sandbox_payment_confirmed' || (finalStatus && Boolean(reference?.payment_event_id));
    return NextResponse.json({ booking: {
      id: row.id, offerId: row.offer_id, status: row.status, currency: row.currency, totalAmount: row.total_amount,
      itinerary: typeof row.itinerary === 'string' ? JSON.parse(row.itinerary) : row.itinerary,
      passengers: typeof row.passengers === 'string' ? JSON.parse(row.passengers) : row.passengers,
      contact: typeof row.contact === 'string' ? JSON.parse(row.contact) : row.contact,
      createdAt: row.created_at, updatedAt: row.updated_at, payment, paymentMethod, paymentConfirmed,
      canExtend, extension,
      conditions: await bookingFareConditions(row.itinerary, row.status === 'ticket_issued' ? hold?.duffel_id : null),
      holdExpiresAt: hold?.expires_at,
      priceExpiresAt: hold?.price_expires_at,
      bookingReference: row.status === 'ticket_issued' ? hold?.booking_reference : null,
      tickets: row.status === 'ticket_issued' ? (typeof hold?.documents === 'string' ? JSON.parse(hold.documents) : hold?.documents) : null,
    } });
  } catch (error) {
    console.error('account-booking-detail', error?.name ?? 'Error');
    return NextResponse.json({ error: 'Não foi possível obter o pedido de reserva.' }, { status: 500 });
  }
}
