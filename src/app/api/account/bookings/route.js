import { NextResponse } from 'next/server';
import { sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureBookingDraftSchema } from '@/lib/db';

export const runtime = 'nodejs';

export async function GET(request) {
  try {
    const session = sessionFromToken(request.cookies.get(SESSION_COOKIE)?.value);
    if (!session?.sub) return NextResponse.json({ error: 'Inicie sessão para consultar reservas.' }, { status: 401 });
    const db = await ensureBookingDraftSchema();
    const [rows] = await db.execute(
      'SELECT id, offer_id, status, currency, total_amount, itinerary, contact, created_at, updated_at FROM flight_booking_drafts WHERE customer_id = ? ORDER BY created_at DESC',
      [session.sub]
    );
    const bookings = rows.map((row) => ({
      id: row.id,
      offerId: row.offer_id,
      status: row.status,
      currency: row.currency,
      totalAmount: row.total_amount,
      itinerary: typeof row.itinerary === 'string' ? JSON.parse(row.itinerary) : row.itinerary,
      contact: typeof row.contact === 'string' ? JSON.parse(row.contact) : row.contact,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
    return NextResponse.json({ bookings });
  } catch (error) {
    return NextResponse.json({ error: error.message || 'Não foi possível obter reservas.' }, { status: 500 });
  }
}
