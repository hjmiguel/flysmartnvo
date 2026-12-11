import { NextResponse } from 'next/server';
import { DuffelError, duffelRequest, toAirportSuggestion } from '@/lib/duffel';

export const runtime = 'nodejs';

export async function GET(request) {
  const query = new URL(request.url).searchParams.get('query')?.trim() || '';
  if (query.length < 2 || query.length > 80) {
    return NextResponse.json({ data: [] });
  }

  try {
    const result = await duffelRequest(`/places/suggestions?query=${encodeURIComponent(query)}`, { method: 'GET' });
    return NextResponse.json({ data: (result.data || []).slice(0, 10).map(toAirportSuggestion) });
  } catch (error) {
    const status = error instanceof DuffelError ? error.status : 502;
    return NextResponse.json({ error: error.message || 'Não foi possível pesquisar aeroportos.' }, { status });
  }
}
