'use client';

import React from 'react';
import { Alert, Box, Card, CardContent, CircularProgress, Divider, Grid, Stack, Typography } from '@mui/material';
import { bookingStatusLabels } from '@/lib/flight-payment-methods';

const cabinLabels = { economy: 'Económica', premium_economy: 'Económica premium', business: 'Executiva', first: 'Primeira classe' };
const travellerLabels = { adult: 'Adulto', child: 'Criança', children: 'Criança', infant: 'Bebé', infant_without_seat: 'Bebé sem lugar' };

function formatSchedule(date, time, timestamp) {
  const [year, month, day] = (date || timestamp?.slice(0, 10) || '').split('-');
  const clock = (time || timestamp?.slice(11, 16) || '').slice(0, 5);
  return [day && month && year ? `${day}/${month}/${year}` : null, clock].filter(Boolean).join(' · ');
}

function FlightSegment({ segment }) {
  const origin = segment.departure_code || segment.origin?.iataCode || segment.origin?.iata_code;
  const destination = segment.arrival_code || segment.destination?.iataCode || segment.destination?.iata_code;
  const carrier = segment.marketing_carrier || segment.operating_carrier;
  const carrierCode = segment.img === 'XX' ? null : segment.img || carrier?.iata_code;
  const number = segment.flight_no || segment.marketing_carrier_flight_number || segment.operating_carrier_flight_number;
  const flight = number && carrierCode && !String(number).startsWith(carrierCode) ? `${carrierCode} ${number}` : number;
  const baggage = segment.baggage;
  const details = [segment.airline || carrier?.name, flight && `Voo ${flight}`, cabinLabels[segment.class]].filter(Boolean);

  return <Box component="li" sx={{ listStyle: 'none', border: 1, borderColor: 'divider', borderRadius: 2, p: 2 }}>
    {details.length ? <Typography color="text.secondary" variant="body2" sx={{ mb: 1.5 }}>{details.join(' · ')}</Typography> : null}
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, sm: 6 }}>
        <Typography variant="overline">Partida</Typography>
        <Typography fontWeight={700}>{[origin, segment.departure_airport || segment.origin?.name].filter(Boolean).join(' · ') || 'Aeroporto por confirmar'}</Typography>
        <Typography color="text.secondary">{formatSchedule(segment.departure_date, segment.departure_time, segment.departureAt || segment.departing_at) || 'Horário por confirmar'}</Typography>
      </Grid>
      <Grid size={{ xs: 12, sm: 6 }}>
        <Typography variant="overline">Chegada</Typography>
        <Typography fontWeight={700}>{[destination, segment.arrival_airport || segment.destination?.name].filter(Boolean).join(' · ') || 'Aeroporto por confirmar'}</Typography>
        <Typography color="text.secondary">{formatSchedule(segment.arrival_date, segment.arrival_time, segment.arrivalAt || segment.arriving_at) || 'Horário por confirmar'}</Typography>
      </Grid>
    </Grid>
    {Number.isInteger(baggage) && baggage >= 0 ? <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5 }}>Bagagem de porão indicada na oferta: {baggage} {baggage === 1 ? 'peça' : 'peças'}</Typography> : null}
  </Box>;
}

export default function BookingDetail({ id }) {
  const [booking, setBooking] = React.useState(null);
  const [error, setError] = React.useState('');
  React.useEffect(() => { fetch(`/api/account/bookings/${id}`).then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.error); setBooking(result.booking); }).catch((requestError) => setError(requestError.message || 'Não foi possível carregar o pedido.')); }, [id]);
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!booking) return <Box py={6} textAlign="center"><CircularProgress /></Box>;
  const slices = (Array.isArray(booking.itinerary) ? booking.itinerary : [])
    .map((slice) => Array.isArray(slice) ? slice : Array.isArray(slice?.segments) ? slice.segments : [slice])
    .map((slice) => slice.filter((segment) => segment && typeof segment === 'object'))
    .filter((slice) => slice.length > 0);
  const payment = booking.payment;
  const expired = payment && Date.parse(payment.expiresAt) <= Date.now();
  return <Grid container justifyContent="center"><Grid size={{ xs: 12, md: 9 }}><Card><CardContent><Stack spacing={3}>
    <Typography variant="h5">Pedido de reserva {booking.id.slice(0, 8).toUpperCase()}</Typography>
    <Alert severity="info">{expired ? 'Referência de teste expirada' : bookingStatusLabels[booking.status] ?? booking.status}. Emissão do bilhete pendente.</Alert>
    {booking.status === 'financing_pending' ? <Typography>O pedido foi registado para análise. A aprovação do financiamento será comunicada pela equipa.</Typography> : null}
    {payment && !expired ? <Alert severity="info">
      <Typography fontWeight={700}>Multicaixa Express · Referência de teste</Typography>
      <Typography>Entidade {payment.entity} · Referência {payment.reference}</Typography>
      <Typography>{Number(payment.amount).toLocaleString('pt-PT', { style: 'currency', currency: 'AOA' })}</Typography>
      <Typography>Válida até {new Date(payment.expiresAt).toLocaleString('pt-PT', { timeZone: 'Africa/Luanda' })} (Luanda).</Typography>
    </Alert> : null}
    <Grid container spacing={2}><Grid size={{ xs: 12, sm: 6 }}><Typography variant="overline">Contacto</Typography><Typography>{booking.contact.firstName} {booking.contact.lastName}</Typography><Typography color="text.secondary">{booking.contact.email} · {booking.contact.phone}</Typography></Grid><Grid size={{ xs: 12, sm: 6 }}><Typography variant="overline">Total</Typography><Typography variant="h5">{booking.currency} {booking.totalAmount}</Typography><Typography color="text.secondary">Criado em {new Date(booking.createdAt).toLocaleString('pt-PT')}</Typography></Grid></Grid>
    <Divider />
    <Typography variant="h6">Viajantes</Typography>{booking.passengers.map((passenger) => <Typography key={passenger.id}>{passenger.name.firstName} {passenger.name.lastName}{travellerLabels[passenger.type] ? ` · ${travellerLabels[passenger.type]}` : ''}</Typography>)}
    <Divider />
    <Typography variant="h6">Itinerário</Typography>
    {slices.length ? slices.map((slice, index) => <Box key={`${slice[0].id || 'slice'}-${index}`}>
      <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>{slices.length === 2 ? (index === 0 ? 'Ida' : 'Regresso') : `Trecho ${index + 1}`}</Typography>
      <Stack component="ul" spacing={1.5} sx={{ m: 0, p: 0 }}>
        {slice.map((segment, position) => <FlightSegment key={`${segment.id || 'segment'}-${position}`} segment={segment} />)}
      </Stack>
    </Box>) : <Typography color="text.secondary">O itinerário ainda não está disponível para este pedido.</Typography>}
  </Stack></CardContent></Card></Grid></Grid>;
}
