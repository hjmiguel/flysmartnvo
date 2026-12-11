import { NextResponse } from 'next/server';
import { amountInKwanza, sandboxConfig } from '@/lib/proxypay-sandbox';
import { DuffelError, duffelRequest, toFlightCard } from '@/lib/duffel';

export const runtime = 'nodejs';

export async function GET(_request, { params }) {
  const { id } = await params;
  if (!/^off_[A-Za-z0-9]+$/.test(id || '')) {
    return NextResponse.json({ error: 'Oferta inválida.' }, { status: 400 });
  }

  try {
    const result = await duffelRequest(`/air/offers/${id}`, { method: 'GET' });
    const offer = result.data;
    const sandbox = sandboxConfig();
    return NextResponse.json({
      offer: {
        offerId: offer.id,
        itinerary: toFlightCard(offer),
        currency: offer.total_currency,
        price: offer.total_amount,
        passengerIds: offer.passengers?.map(({ id }) => id) || [],
        holdAvailable: offer.payment_requirements?.requires_instant_payment === false,
        sandboxAmount: sandbox ? amountInKwanza(offer.total_amount, offer.total_currency, sandbox.exchangeRate) : null,
        expiresAt: offer.expires_at || null,
      },
    });
  } catch (error) {
    const status = error instanceof DuffelError ? error.status : 502;
    return NextResponse.json({ error: error.message || 'Não foi possível revalidar esta oferta.' }, { status });
  }
}
