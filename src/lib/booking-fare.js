import { duffelRequest } from './duffel';
import { describeFareConditions } from './fare-conditions.mjs';

export async function bookingFareConditions(itinerary, duffelId) {
  let order;
  if (/^ord_[A-Za-z0-9]+$/.test(duffelId || '')) {
    try {
      const result = await duffelRequest(`/air/orders/${duffelId}`, { signal: AbortSignal.timeout(2500) });
      order = result.data;
    } catch {
      // The saved offer remains available when Duffel cannot be reached.
    }
  }
  return describeFareConditions(itinerary, order);
}
