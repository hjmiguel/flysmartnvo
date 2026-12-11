import { ensureFlightOrderSchema, ensureHoldExtensionSchema, ensureSandboxPaymentSchema } from '@/lib/db';
import { EXTENSION_AMOUNT } from '@/lib/flight-orders';
import { parsePayment, sandboxConfig } from '@/lib/proxypay-sandbox';

export const runtime = 'nodejs';

export async function POST(request) {
  const config = sandboxConfig();
  if (!config) return new Response(null, { status: 404 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength > 16_384) return new Response(null, { status: 413 });
  const payment = parsePayment(bytes, request.headers.get('X-Signature'), config.key);
  if (!payment || payment.entity !== config.entity) return new Response(null, { status: 400 });

  const db = await ensureSandboxPaymentSchema();
  await ensureFlightOrderSchema(db);
  await ensureHoldExtensionSchema(db);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[row]] = await connection.execute('SELECT * FROM flight_sandbox_payments WHERE reference_id = ? AND entity = ? FOR UPDATE', [payment.reference, payment.entity]);
    if (!row) {
      const [[extension]] = await connection.execute(`SELECT e.*, o.extension_until, b.status AS booking_status
        FROM flight_hold_extensions e JOIN flight_orders o ON o.booking_id = e.booking_id
        JOIN flight_booking_drafts b ON b.id = e.booking_id
        WHERE e.reference_id = ? AND e.entity = ? FOR UPDATE`, [payment.reference, payment.entity]);
      if (!extension || (extension.payment_event_id && extension.payment_event_id !== payment.id)) {
        await connection.rollback();
        return new Response(null, { status: extension ? 409 : 404 });
      }
      if (!extension.payment_event_id) {
        const accepted = payment.amount === EXTENSION_AMOUNT && payment.paidAt <= extension.expires_at.getTime() &&
          extension.extension_until > new Date() &&
          ['financing_pending', 'awaiting_sandbox_payment', 'sandbox_reference_pending'].includes(extension.booking_status);
        await connection.execute('UPDATE flight_hold_extensions SET payment_event_id = ?, status = ? WHERE booking_id = ?',
          [payment.id, accepted ? 'confirmed' : 'review', extension.booking_id]);
        if (accepted) {
          await connection.execute('UPDATE flight_orders SET expires_at = extension_until, price_expires_at = extension_until WHERE booking_id = ?', [extension.booking_id]);
          await connection.execute('UPDATE flight_sandbox_payments SET expires_at = ? WHERE booking_id = ? AND payment_event_id IS NULL', [extension.extension_until, extension.booking_id]);
          await connection.execute("UPDATE flight_booking_drafts SET status = 'sandbox_reference_pending' WHERE id = ? AND status = 'awaiting_sandbox_payment'", [extension.booking_id]);
        }
      }
      await connection.commit();
      return new Response(null, { status: 204 });
    }
    if (row.payment_event_id && row.payment_event_id !== payment.id) {
      await connection.rollback();
      return new Response(null, { status: 409 });
    }
    if (!row.payment_event_id) {
      const status = row.amount === payment.amount && payment.paidAt <= row.expires_at.getTime()
        ? 'sandbox_payment_confirmed' : 'sandbox_payment_review';
      await connection.execute('UPDATE flight_sandbox_payments SET payment_event_id = ? WHERE booking_id = ?', [payment.id, row.booking_id]);
      await connection.execute('UPDATE flight_booking_drafts SET status = ? WHERE id = ?', [status, row.booking_id]);
    }
    await connection.commit();
    return new Response(null, { status: 204 });
  } catch (error) {
    await connection.rollback();
    console.error('proxypay-sandbox-notification', error?.name ?? 'unknown');
    return new Response(null, { status: error?.code === 'ER_DUP_ENTRY' ? 409 : 503 });
  } finally {
    connection.release();
  }
}
