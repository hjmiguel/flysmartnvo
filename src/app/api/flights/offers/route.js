import { NextResponse } from 'next/server';
import { buildOfferRequest, DuffelError, duffelRequest, toFlightCard } from '@/lib/duffel';

export const runtime = 'nodejs';

export async function POST(request) {
  try {
    const input = await request.json();
    const data = buildOfferRequest(input);
    const result = await duffelRequest('/air/offer_requests?return_offers=true&supplier_timeout=10000', {
      method: 'POST',
      body: JSON.stringify({ data }),
    });
    const offers = (result.data?.offers || []).slice(0, 100).map(toFlightCard).filter((offer) => offer.length);
    return NextResponse.json({ offerRequestId: result.data?.id, offers });
  } catch (error) {
    const status = error instanceof DuffelError ? error.status : 502;
    return NextResponse.json({ error: error.message || 'Não foi possível pesquisar voos.' }, { status });
  }
}
