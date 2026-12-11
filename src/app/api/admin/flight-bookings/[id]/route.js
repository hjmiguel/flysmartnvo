import { NextResponse } from 'next/server';
import { isBookingAdmin, sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureBookingDraftSchema, ensureFlightOrderSchema } from '@/lib/db';
import { duffelRequest } from '@/lib/duffel';
import { testOrdersEnabled } from '@/lib/flight-orders';

function failure(error, status) {
  return NextResponse.json({ error }, { status });
}

export async function POST(request, { params }) {
  const session = sessionFromToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!isBookingAdmin(session)) return failure('Acesso reservado à equipa de reservas.', 403);
  if (request.headers.get('sec-fetch-site') === 'cross-site') return failure('Pedido inválido.', 403);
  const { id } = await params;
  const { action } = await request.json().catch(() => ({}));
  if (!['approve', 'decline', 'issue', 'refresh'].includes(action)) return failure('Acção inválida.', 400);
  if (!testOrdersEnabled()) return failure('A gestão de emissão está disponível em modo de teste.', 409);
  const db = await ensureBookingDraftSchema();
  await ensureFlightOrderSchema(db);

  if (action === 'approve' || action === 'decline') {
    const status = action === 'approve' ? 'financing_approved' : 'financing_declined';
    const [result] = await db.execute("UPDATE flight_booking_drafts SET status = ? WHERE id = ? AND status = 'financing_pending'", [status, id]);
    return result.affectedRows ? NextResponse.json({ status }) : failure('O pedido já foi analisado.', 409);
  }

  const [[booking]] = await db.execute(`
    SELECT b.status, b.currency, b.total_amount, o.duffel_id, o.expires_at
    FROM flight_booking_drafts b JOIN flight_orders o ON o.booking_id = b.id WHERE b.id = ?`, [id]);
  if (!booking?.duffel_id) return failure('O pedido ainda não tem pré-reserva na companhia.', 409);

  if (action === 'issue') {
    if (booking.expires_at <= new Date()) return failure('O prazo da pré-reserva terminou.', 409);
    const [claim] = await db.execute(`UPDATE flight_booking_drafts SET status = 'ticketing_pending'
      WHERE id = ? AND status IN ('sandbox_payment_confirmed', 'financing_approved')`, [id]);
    if (!claim.affectedRows) return failure('A emissão exige confirmação prévia do pagamento ou do financiamento.', 409);
  } else if (!['ticketing_pending', 'ticketing_review'].includes(booking.status)) {
    return failure('A emissão ainda não foi iniciada.', 409);
  }

  const path = `/air/orders/${booking.duffel_id}`;
  const options = () => ({ signal: AbortSignal.timeout(25_000) });
  try {
    let { data: order } = await duffelRequest(path, options());
    if (order.live_mode !== false) throw new Error('unexpected_live_order');
    if (action === 'issue' && order.payment_status?.awaiting_payment) {
      if (Date.parse(order.payment_status.payment_required_by) <= Date.now() ||
          order.total_currency !== booking.currency || Number(order.total_amount) !== Number(booking.total_amount)) {
        await db.execute("UPDATE flight_booking_drafts SET status = 'ticketing_review' WHERE id = ? AND status = 'ticketing_pending'", [id]);
        return failure('O prazo ou o preço mudou. Confirme as condições com o cliente antes da emissão.', 409);
      }
      await duffelRequest('/air/payments', {
        ...options(),
        method: 'POST',
        body: JSON.stringify({ data: { order_id: order.id, payment: { type: 'balance', currency: order.total_currency, amount: order.total_amount } } }),
      });
      ({ data: order } = await duffelRequest(path, options()));
    }
    const tickets = order.documents?.filter(({ type, unique_identifier }) => type === 'electronic_ticket' && unique_identifier).map(({ unique_identifier }) => unique_identifier) || [];
    if (tickets.length && order.booking_reference && order.payment_status?.awaiting_payment === false) {
      await db.execute('UPDATE flight_orders SET booking_reference = ?, documents = ? WHERE booking_id = ?', [order.booking_reference, JSON.stringify(tickets), id]);
      await db.execute("UPDATE flight_booking_drafts SET status = 'ticket_issued' WHERE id = ? AND status IN ('ticketing_pending', 'ticketing_review')", [id]);
      return NextResponse.json({ status: 'ticket_issued' });
    }
    return NextResponse.json({ status: booking.status === 'ticketing_review' ? 'ticketing_review' : 'ticketing_pending' });
  } catch (error) {
    await db.execute("UPDATE flight_booking_drafts SET status = 'ticketing_review' WHERE id = ? AND status = 'ticketing_pending'", [id]);
    console.error('flight-ticketing', error?.name ?? 'unknown');
    return failure('A emissão ficou em revisão. Consulte o estado antes de repetir.', 502);
  }
}
