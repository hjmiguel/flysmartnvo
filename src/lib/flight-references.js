import { NextResponse } from 'next/server';
import { allocateReference, registerReference } from './proxypay-sandbox';

export async function prepareReference(db, id, config) {
  const [[payment]] = await db.execute('SELECT * FROM flight_sandbox_payments WHERE booking_id = ?', [id]);
  if (!payment || payment.entity !== config.entity || payment.expires_at <= new Date()) {
    return NextResponse.json({ error: 'O prazo da referência terminou. Faça uma nova pesquisa.' }, { status: 409 });
  }

  if (!payment.reference_id) {
    const reference = await allocateReference(config.key);
    await db.execute('UPDATE flight_sandbox_payments SET reference_id = ? WHERE booking_id = ? AND reference_id IS NULL', [reference, id]);
  }
  const [[current]] = await db.execute(`SELECT p.*, b.status FROM flight_sandbox_payments p
    JOIN flight_booking_drafts b ON b.id = p.booking_id WHERE p.booking_id = ?`, [id]);
  if (current.status === 'sandbox_reference_pending') {
    await registerReference(config.key, { reference: current.reference_id, amount: current.amount, expiresAt: current.expires_at, bookingId: id });
    await db.execute("UPDATE flight_booking_drafts SET status = 'awaiting_sandbox_payment' WHERE id = ? AND status = 'sandbox_reference_pending'", [id]);
  }
  const [[booking]] = await db.execute('SELECT status FROM flight_booking_drafts WHERE id = ?', [id]);
  return NextResponse.json({ id, status: booking.status, payment: {
    entity: current.entity, reference: String(current.reference_id).padStart(9, '0'),
    amount: current.amount, expiresAt: current.expires_at.toISOString(),
  } }, { status: 201 });
}
