import { snapshotBags, snapshotFareConditions } from './fare-conditions.mjs';

const DUFFEL_BASE_URL = process.env.DUFFEL_API_BASE_URL || 'https://api.duffel.com';

export class DuffelError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}

export async function duffelRequest(path, options = {}) {
  const token = process.env.DUFFEL_ACCESS_TOKEN;

  if (!token) {
    throw new DuffelError('A integração de voos não está configurada.', 503);
  }

  const response = await fetch(`${DUFFEL_BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'Duffel-Version': 'v2',
      Authorization: `Bearer ${token}`,
      ...options.headers,
    },
    cache: 'no-store',
  });

  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = body?.errors?.[0]?.message || body?.errors?.[0]?.title || 'Não foi possível consultar voos neste momento.';
    throw new DuffelError(message, response.status >= 500 ? 502 : response.status);
  }

  return body;
}

export function toAirportSuggestion(place) {
  return {
    id: place.id,
    city: place.city_name || place.city?.name || place.name,
    code: place.iata_code,
    airport: place.name,
    type: place.type,
    country: place.iata_country_code || '',
  };
}

function isoDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

export function buildOfferRequest(input) {
  const origin = String(input.origin || '').toUpperCase();
  const destination = String(input.destination || '').toUpperCase();
  const departureDate = isoDate(input.departure_date);
  const returnDate = isoDate(input.return_date);
  const adults = Number(input.adults || 0);
  const children = Number(input.childrens || input.children || 0);
  const infants = Number(input.infants || 0);
  const cabinClasses = ['economy', 'premium_economy', 'business', 'first'];
  const cabinClass = String(input.class || 'economy').replace('economy-premium', 'premium_economy');

  if (!/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination) {
    throw new DuffelError('Seleccione aeroportos de partida e chegada válidos.', 400);
  }
  if (!departureDate || (input.type === 'round' && (!returnDate || returnDate < departureDate))) {
    throw new DuffelError('Seleccione datas de viagem válidas.', 400);
  }
  if (!Number.isInteger(adults) || adults < 1 || adults > 9 || children < 0 || infants < 0 || adults + children + infants > 9 || infants > adults) {
    throw new DuffelError('Verifique o número de viajantes.', 400);
  }

  const passengers = [
    ...Array.from({ length: adults }, () => ({ type: 'adult' })),
    ...Array.from({ length: children }, () => ({ type: 'child', age: 12 })),
    ...Array.from({ length: infants }, () => ({ type: 'infant_without_seat', age: 1 })),
  ];
  const slices = [{ origin, destination, departure_date: departureDate }];
  if (input.type === 'round') slices.push({ origin: destination, destination: origin, departure_date: returnDate });

  return { slices, passengers, cabin_class: cabinClasses.includes(cabinClass) ? cabinClass : 'economy' };
}

function timePart(value) {
  return value ? value.slice(11, 19) : '';
}

function datePart(value) {
  return value ? value.slice(0, 10) : '';
}

export function toFlightCard(offer) {
  const slices = (offer.slices || []).map((slice) =>
    (slice.segments || []).map((segment) => {
      const carrier = segment.marketing_carrier || segment.operating_carrier || {};
      const baggage = segment.passengers?.[0]?.baggages?.find((item) => item.type === 'checked')?.quantity;
      return {
        id: segment.id,
        img: carrier.iata_code || 'XX',
        airline: carrier.name || 'Companhia aérea',
        flight_no: segment.marketing_carrier_flight_number || segment.operating_carrier_flight_number || '',
        class: segment.passengers?.[0]?.cabin_class || offer.slices?.[0]?.segments?.[0]?.passengers?.[0]?.cabin_class || 'economy',
        departure_time: timePart(segment.departing_at),
        arrival_time: timePart(segment.arriving_at),
        departure_date: datePart(segment.departing_at),
        arrival_date: datePart(segment.arriving_at),
        departure_code: segment.origin?.iata_code || '',
        arrival_code: segment.destination?.iata_code || '',
        departure_airport: segment.origin?.name || '',
        departure_terminal: segment.origin_terminal || null,
        arrival_terminal: segment.destination_terminal || null,
        operating_airline: segment.operating_carrier?.name || null,
        stops: (segment.stops || []).map(({ airport }) => ({
          code: airport?.iata_code,
          name: airport?.name,
        })),
        arrival_airport: segment.destination?.name || '',
        arrivalAirportName: segment.destination?.name || '',
        total_duration: slice.duration || segment.duration || 'PT0H0M',
        duration_time: segment.duration || 'PT0H0M',
        price: offer.total_amount,
        currency: offer.total_currency,
        baggage,
        baggage_by_traveler: snapshotBags(segment.passengers),
        fare_conditions: snapshotFareConditions(offer.conditions),
        slice_change: snapshotFareConditions(slice.conditions).change_before_departure,
        refundable: Boolean(offer.conditions?.refund_before_departure?.allowed),
        offerId: offer.id,
      };
    })
  );
  return slices;
}
