import { randomUUID } from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureBookingDraftSchema } from '@/lib/db';
import { DuffelError, duffelRequest, toFlightCard } from '@/lib/duffel';

export const runtime = 'nodejs';

function invalid(message) {
  return NextResponse.json({ error: message }, { status: 400 });
}

export async function POST(request) {
  try {
    const session = sessionFromToken((await cookies()).get(SESSION_COOKIE)?.value);
    if (!session?.sub) return NextResponse.json({ error: 'Inicie sessão para continuar a reserva.' }, { status: 401 });
    const body = await request.json();
    const offerId = String(body?.offerId || '');
    const contact = body?.contact || {};
    const passengers = Array.isArray(body?.passengers) ? body.passengers : [];
    if (!/^off_[A-Za-z0-9]+$/.test(offerId)) return invalid('Oferta inválida.');
    if (!contact.firstName || !contact.lastName || !/^\S+@\S+\.\S+$/.test(contact.email || '') || !contact.phone) {
      return invalid('Preencha os dados de contacto válidos.');
    }
    if (!passengers.length || passengers.some((passenger) => !passenger?.name?.firstName || !passenger?.name?.lastName || !passenger?.dateOfBirth || !passenger?.gender)) {
      return invalid('Preencha os dados obrigatórios de todos os viajantes.');
    }

    // Never trust a price or itinerary received from the browser: fetch the latest offer first.
    const result = await duffelRequest(`/air/offers/${offerId}`, { method: 'GET' });
    const offer = result.data;
    const id = randomUUID();
    const db = await ensureBookingDraftSchema();
    await db.execute(
      `INSERT INTO flight_booking_drafts
       (id, customer_id, offer_id, status, currency, total_amount, itinerary, passengers, contact)
       VALUES (?, ?, ?, 'pending_contact', ?, ?, ?, ?, ?)`,
      [
        id,
        session.sub,
        offer.id,
        offer.total_currency,
        offer.total_amount,
        JSON.stringify(toFlightCard(offer)),
        JSON.stringify(passengers),
        JSON.stringify({ firstName: contact.firstName, lastName: contact.lastName, email: contact.email, phone: contact.phone }),
      ]
    );
    return NextResponse.json({ id, status: 'pending_contact', currency: offer.total_currency, totalAmount: offer.total_amount }, { status: 201 });
  } catch (error) {
    const status = error instanceof DuffelError ? error.status : 500;
    return NextResponse.json({ error: error.message || 'Não foi possível criar o pedido de reserva.' }, { status });
  }
}
