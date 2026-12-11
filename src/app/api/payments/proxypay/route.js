import { ensureSandboxPaymentSchema } from '@/lib/db';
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
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [[row]] = await connection.execute('SELECT * FROM flight_sandbox_payments WHERE reference_id = ? AND entity = ? FOR UPDATE', [payment.reference, payment.entity]);
    if (!row || (row.payment_event_id && row.payment_event_id !== payment.id)) {
      await connection.rollback();
      return new Response(null, { status: row ? 409 : 404 });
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
