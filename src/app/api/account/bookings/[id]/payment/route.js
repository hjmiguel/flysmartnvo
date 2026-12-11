import { NextResponse } from 'next/server';
import { sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureBookingDraftSchema, ensureFlightOrderSchema, ensureHoldExtensionSchema, ensureSandboxPaymentSchema } from '@/lib/db';
import { EXTENSION_AMOUNT } from '@/lib/flight-orders';
import { prepareReference } from '@/lib/flight-references';
import { allocateReference, registerReference, sandboxConfig } from '@/lib/proxypay-sandbox';

function failure(error, status) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request, { params }) {
  const session = sessionFromToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session?.sub) return failure('Inicie sessão para consultar a reserva.', 401);
  const config = sandboxConfig();
  if (!config) return failure('Multicaixa de teste indisponível.', 503);
  const { id } = await params;
  const { action, acceptNonRefundable } = await request.json().catch(() => ({}));
  if (!['extension', 'fare'].includes(action)) return failure('Acção inválida.', 400);

  try {
    const db = await ensureBookingDraftSchema();
    await ensureFlightOrderSchema(db);
    const [[booking]] = await db.execute(`SELECT b.status, o.expires_at, o.extension_until
      FROM flight_booking_drafts b LEFT JOIN flight_orders o ON o.booking_id = b.id
      WHERE b.id = ? AND b.customer_id = ?`, [id, session.sub]);
    if (!booking) return failure('Pedido de reserva não encontrado.', 404);

    if (action === 'fare') {
      if (booking.status !== 'sandbox_reference_pending') return failure('Já existe uma referência ou o pedido foi actualizado.', 409);
      await ensureSandboxPaymentSchema(db);
      return await prepareReference(db, id, config);
    }

    const canExtend = ['financing_pending', 'awaiting_sandbox_payment', 'sandbox_reference_pending'].includes(booking.status) &&
      booking.extension_until > booking.expires_at && booking.expires_at > new Date(Date.now() + 120_000);
    if (!canExtend || acceptNonRefundable !== true) return failure('A extensão deixou de estar disponível ou ainda não foi aceite.', 409);

    await ensureHoldExtensionSchema(db);
    await db.execute(`INSERT INTO flight_hold_extensions (booking_id, entity, expires_at) VALUES (?, ?, ?)
      ON DUPLICATE KEY UPDATE booking_id = booking_id`, [id, config.entity, booking.expires_at]);
    let [[payment]] = await db.execute('SELECT * FROM flight_hold_extensions WHERE booking_id = ?', [id]);
    if (payment.status !== 'pending' || payment.expires_at <= new Date() || payment.entity !== config.entity) {
      return failure('O pedido de extensão já foi processado.', 409);
    }
    if (!payment.reference_id) {
      const reference = await allocateReference(config.key);
      await db.execute('UPDATE flight_hold_extensions SET reference_id = ? WHERE booking_id = ? AND reference_id IS NULL', [reference, id]);
      [[payment]] = await db.execute('SELECT * FROM flight_hold_extensions WHERE booking_id = ?', [id]);
    }
    if (!payment.registered) {
      await registerReference(config.key, { reference: payment.reference_id, amount: EXTENSION_AMOUNT, expiresAt: payment.expires_at, bookingId: id });
      await db.execute('UPDATE flight_hold_extensions SET registered = TRUE WHERE booking_id = ?', [id]);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('flight-reference', error?.name ?? 'unknown');
    return failure('Não foi possível preparar a referência. Volte a tentar.', 503);
  }
}
