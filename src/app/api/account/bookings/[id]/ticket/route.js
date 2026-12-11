import { NextResponse } from 'next/server';
import { sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureBookingDraftSchema, ensureFlightOrderSchema } from '@/lib/db';
import { createTicketPdf, ticketNumbers } from '@/lib/ticket-pdf.mjs';

import { bookingFareConditions } from '@/lib/booking-fare';

export const runtime = 'nodejs';

const unavailable = () => NextResponse.json({ error: 'Bilhete indisponível.' }, {
  status: 404,
  headers: { 'Cache-Control': 'private, no-store' },
});

export async function GET(request, { params }) {
  const session = sessionFromToken(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session?.sub) {
    return NextResponse.json({ error: 'Inicie sessão para descarregar o bilhete.' }, {
      status: 401,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }
  const { id } = await params;
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id)) return unavailable();

  try {
    const db = await ensureBookingDraftSchema();
    await ensureFlightOrderSchema(db);
    const [[row]] = await db.execute(`
      SELECT b.id, b.itinerary, o.booking_reference, o.documents, o.duffel_id
      FROM flight_booking_drafts b
      INNER JOIN flight_orders o ON o.booking_id = b.id
      WHERE b.id = ? AND b.customer_id = ? AND b.status = 'ticket_issued'
      LIMIT 1`, [id, session.sub]);
    if (!row) return unavailable();

    const tickets = ticketNumbers(row.documents);
    if (!tickets.length) return unavailable();
    const pdf = await createTicketPdf({
      id: row.id, itinerary: row.itinerary, bookingReference: row.booking_reference, tickets,
      conditions: await bookingFareConditions(row.itinerary, row.duffel_id),
    });
    return new Response(pdf, {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="FlySmart-Bilhete-${id.slice(0, 8).toUpperCase()}.pdf"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (error) {
    console.error('customer-ticket-pdf', error?.name ?? 'Error');
    return NextResponse.json({ error: 'Não foi possível gerar o bilhete. Tente novamente.' }, {
      status: 500,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }
}
