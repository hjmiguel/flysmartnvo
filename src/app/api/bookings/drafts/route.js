import { randomUUID } from 'crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureBookingDraftSchema, ensureFlightOrderSchema, ensureSandboxPaymentSchema } from '@/lib/db';
import { DuffelError, duffelRequest, toFlightCard } from '@/lib/duffel';
import { holdDeadlines, holdFlight, testOrdersEnabled } from '@/lib/flight-orders';
import { FINANCING, MULTICAIXA } from '@/lib/flight-payment-methods';
import { amountInKwanza, sandboxConfig } from '@/lib/proxypay-sandbox';

import { prepareReference } from '@/lib/flight-references';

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
    const hold = Boolean(method && testOrdersEnabled());
    if (hold) await ensureFlightOrderSchema(db);
    const id = method ? body.requestId : randomUUID();
    const findDraft = async () => (await db.execute('SELECT customer_id, offer_id, status FROM flight_booking_drafts WHERE id = ?', [id]))[0][0];
    const existing = method ? await findDraft() : null;
    const respond = async (draft) => {
      if (draft?.customer_id === session.sub && draft.offer_id === offerId && ['hold_preparing', 'hold_review'].includes(draft.status)) {
        return NextResponse.json({ id, status: draft.status }, { status: 202 });
      }
      if (!draft || draft.customer_id !== session.sub || draft.offer_id !== offerId ||
        (method === FINANCING ? draft.status !== 'financing_pending' : !/^(sandbox_|awaiting_sandbox_)/.test(draft.status))) {
        return NextResponse.json({ error: 'O pedido já existe com outros dados.' }, { status: 409 });
      }
      if (!config) return NextResponse.json({ id, status: draft.status }, { status: 201 });
      try {
        return await prepareReference(db, id, config);
      } catch (error) {
        if (draft.status !== 'sandbox_reference_pending') throw error;
        console.error('flight-sandbox-reference', error?.name ?? 'unknown');
        return NextResponse.json({ id, status: draft.status }, { status: 202 });
      }
    };
    if (existing) return await respond(existing);

    const { data: offer } = await duffelRequest(`/air/offers/${offerId}`, { method: 'GET' });
    const expiresAt = new Date(offer?.expires_at);
    if (!offer || !Number.isFinite(expiresAt.getTime()) || expiresAt <= new Date()) return invalid('O prazo da oferta terminou. Faça uma nova pesquisa.');
    if (method && (!Array.isArray(offer.passengers) || offer.passengers.length !== passengers.length)) {
      return invalid('Os viajantes têm de corresponder à oferta seleccionada.');
    }
    const amount = config && amountInKwanza(offer.total_amount, offer.total_currency, config.exchangeRate);
    if (config && body.sandboxAmount !== amount) return invalid('O valor em kwanzas foi actualizado. Verifique a oferta antes de continuar.');
    if (config && (!amount || expiresAt.getTime() - Date.now() < 120_000)) return invalid('Esta oferta já não permite gerar uma referência Multicaixa de teste.');
    const nextStatus = config ? 'sandbox_reference_pending' : method === FINANCING ? 'financing_pending' : 'pending_contact';
    if (hold && offer.payment_requirements?.requires_instant_payment !== false) return invalid('Esta oferta exige pagamento imediato. Escolha outra oferta para pré-reservar.');
    if (hold && (new Set(passengers.map(({ id }) => id)).size !== offer.passengers.length ||
      offer.passengers.some(({ id }) => !passengers.some((passenger) => passenger.id === id)))) {
      return invalid('Os viajantes têm de corresponder à oferta seleccionada.');
    }
    if (method && (body.currency !== offer.total_currency || Number(body.amount) !== Number(offer.total_amount))) {
      return NextResponse.json({ error: 'O preço foi actualizado. Volte a verificar a oferta antes de continuar.' }, { status: 409 });
    }
    const status = hold ? 'hold_preparing' : nextStatus;
    let duplicate = false;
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
      if (config && !hold) await connection.execute('INSERT INTO flight_sandbox_payments (booking_id, entity, amount, expires_at) VALUES (?, ?, ?, ?)', [id, config.entity, amount, expiresAt]);
      await connection.commit();
    } catch (error) {
      await connection.rollback();
      if (error?.code !== 'ER_DUP_ENTRY' || !method) throw error;
      duplicate = true;
    } finally {
      connection.release();
    }
    if (duplicate) return await respond(await findDraft());
    if (hold) {
      try {
        const order = await holdFlight(offer, passengers, contact, id);
        await db.execute('INSERT INTO flight_orders (booking_id, duffel_id, booking_reference) VALUES (?, ?, ?)', [id, order.id, order.booking_reference ?? null]);
        const { expiresAt: heldUntil, priceExpiresAt, extensionUntil } = holdDeadlines(order);
        const referenceDeadline = priceExpiresAt ?? heldUntil;
        if (config && referenceDeadline.getTime() - Date.now() < 120_000) {
          throw new Error('hold_deadline_too_short');
        }
        if (order.total_currency !== offer.total_currency || Number(order.total_amount) !== Number(offer.total_amount)) {
          throw new Error('hold_price_changed');
        }
        const update = await db.getConnection();
        try {
          await update.beginTransaction();
          await update.execute('UPDATE flight_orders SET expires_at = ?, price_expires_at = ?, extension_until = ? WHERE booking_id = ?', [heldUntil, priceExpiresAt, extensionUntil, id]);
          if (config) await update.execute('INSERT INTO flight_sandbox_payments (booking_id, entity, amount, expires_at) VALUES (?, ?, ?, ?)', [id, config.entity, amount, referenceDeadline]);
          await update.execute('UPDATE flight_booking_drafts SET status = ? WHERE id = ?', [nextStatus, id]);
          await update.commit();
        } catch (error) {
          await update.rollback();
          throw error;
        } finally {
          update.release();
        }
      } catch (error) {
        await db.execute("UPDATE flight_booking_drafts SET status = 'hold_review' WHERE id = ?", [id]);
        console.error('flight-hold', error?.name ?? 'unknown');
      }
    }
    if (method) return await respond(await findDraft());
    return NextResponse.json({ id, status, currency: offer.total_currency, totalAmount: offer.total_amount }, { status: 201 });
  } catch (error) {
    if (error instanceof DuffelError) return NextResponse.json({ error: error.message }, { status: error.status });
    console.error('flight-checkout', error?.name ?? 'unknown');
    return NextResponse.json({ error: 'Não foi possível concluir o pedido. Volte a tentar.' }, { status: 503 });
  }
}
