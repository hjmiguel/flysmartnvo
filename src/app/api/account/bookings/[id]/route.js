import { NextResponse } from 'next/server';
import { sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureBookingDraftSchema, ensureSandboxPaymentSchema } from '@/lib/db';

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
    let payment = null;
    if (row.status === 'awaiting_sandbox_payment') {
      await ensureSandboxPaymentSchema(db);
      const [[reference]] = await db.execute('SELECT entity, reference_id, amount, expires_at FROM flight_sandbox_payments WHERE booking_id = ?', [row.id]);
      if (reference) payment = { entity: reference.entity, reference: String(reference.reference_id).padStart(9, '0'), amount: reference.amount, expiresAt: reference.expires_at.toISOString() };
    }
    return NextResponse.json({ booking: {
      id: row.id, offerId: row.offer_id, status: row.status, currency: row.currency, totalAmount: row.total_amount,
      itinerary: typeof row.itinerary === 'string' ? JSON.parse(row.itinerary) : row.itinerary,
      passengers: typeof row.passengers === 'string' ? JSON.parse(row.passengers) : row.passengers,
      contact: typeof row.contact === 'string' ? JSON.parse(row.contact) : row.contact,
      createdAt: row.created_at, updatedAt: row.updated_at, payment,
    } });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Não foi possível obter o pedido de reserva.' }, { status: 500 });
  }
}
