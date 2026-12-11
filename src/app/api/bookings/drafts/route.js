import { randomUUID } from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureBookingDraftSchema, ensureSandboxPaymentSchema } from '@/lib/db';
import { DuffelError, duffelRequest, toFlightCard } from '@/lib/duffel';
import { FINANCING, MULTICAIXA } from '@/lib/flight-payment-methods';
import { allocateReference, amountInKwanza, registerReference, sandboxConfig } from '@/lib/proxypay-sandbox';

export const runtime = 'nodejs';

function invalid(message) {
  return NextResponse.json({ error: message }, { status: 400 });
}

async function prepareReference(db, id, config) {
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

export async function POST(request) {
  try {
    const session = sessionFromToken((await cookies()).get(SESSION_COOKIE)?.value);
    if (!session?.sub) return NextResponse.json({ error: 'Inicie sessão para continuar a reserva.' }, { status: 401 });
    const body = await request.json();
    const offerId = String(body?.offerId || '');
    const contact = body?.contact || {};
    const passengers = Array.isArray(body?.passengers) ? body.passengers : [];
    const method = body?.paymentMethod;
    if (method !== undefined && ![FINANCING, MULTICAIXA].includes(method)) return invalid('Seleccione um método de pagamento válido.');
    if (method && (body?.acceptTerms !== true || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(body?.requestId ?? ''))) {
      return invalid('Aceite os termos e confirme o pedido de pagamento.');
    }
    if (!/^off_[A-Za-z0-9]+$/.test(offerId)) return invalid('Oferta inválida.');
    if (!contact.firstName || !contact.lastName || !/^\S+@\S+\.\S+$/.test(contact.email || '') || !contact.phone) {
      return invalid('Preencha os dados de contacto válidos.');
    }
    if (!passengers.length || passengers.some((passenger) => !passenger?.name?.firstName || !passenger?.name?.lastName || !passenger?.dateOfBirth || !passenger?.gender)) {
      return invalid('Preencha os dados obrigatórios de todos os viajantes.');
    }

    const db = await ensureBookingDraftSchema();
    const config = method === MULTICAIXA ? sandboxConfig() : null;
    if (method === MULTICAIXA && !config) return NextResponse.json({ error: 'Multicaixa Sandbox indisponível.' }, { status: 503 });
    if (config) await ensureSandboxPaymentSchema(db);
    const id = method ? body.requestId : randomUUID();
    const findDraft = async () => (await db.execute('SELECT customer_id, offer_id, status FROM flight_booking_drafts WHERE id = ?', [id]))[0][0];
    const existing = method ? await findDraft() : null;
    const respond = (draft) => {
      if (!draft || draft.customer_id !== session.sub || draft.offer_id !== offerId ||
        (method === FINANCING ? draft.status !== 'financing_pending' : !/^(sandbox_|awaiting_sandbox_)/.test(draft.status))) {
        return NextResponse.json({ error: 'O pedido já existe com outros dados.' }, { status: 409 });
      }
      return config ? prepareReference(db, id, config) : NextResponse.json({ id, status: draft.status }, { status: 201 });
    };
    if (existing) return await respond(existing);

    const { data: offer } = await duffelRequest(`/air/offers/${offerId}`, { method: 'GET' });
    const expiresAt = new Date(offer?.expires_at);
    if (!offer || !Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) return invalid('O prazo da oferta terminou. Faça uma nova pesquisa.');
    if (method && (!Array.isArray(offer.passengers) || offer.passengers.length !== passengers.length)) {
      return invalid('Os viajantes têm de corresponder à oferta seleccionada.');
    }
    const amount = config && amountInKwanza(offer.total_amount, offer.total_currency, config.exchangeRate);
    if (config && (!amount || expiresAt.getTime() - Date.now() < 120_000)) return invalid('Esta oferta já não permite gerar uma referência Multicaixa de teste.');
    const status = config ? 'sandbox_reference_pending' : method === FINANCING ? 'financing_pending' : 'pending_contact';
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      await connection.execute(
      `INSERT INTO flight_booking_drafts
       (id, customer_id, offer_id, status, currency, total_amount, itinerary, passengers, contact)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        session.sub,
        offer.id,
        status,
        offer.total_currency,
        offer.total_amount,
        JSON.stringify(toFlightCard(offer)),
        JSON.stringify(passengers),
        JSON.stringify({ firstName: contact.firstName, lastName: contact.lastName, email: contact.email, phone: contact.phone }),
      ]
      );
      if (config) await connection.execute('INSERT INTO flight_sandbox_payments (booking_id, entity, amount, expires_at) VALUES (?, ?, ?, ?)', [id, config.entity, amount, expiresAt]);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      if (error?.code !== 'ER_DUP_ENTRY' || !method) throw error;
    } finally {
      connection.release();
    }
    if (method) return await respond(await findDraft());
    return NextResponse.json({ id, status, currency: offer.total_currency, totalAmount: offer.total_amount }, { status: 201 });
  } catch (error) {
    if (error instanceof DuffelError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('flight-checkout', error?.name ?? 'unknown');
    return NextResponse.json({ error: 'Não foi possível concluir o pedido. Volte a tentar.' }, { status: 503 });
  }
}
