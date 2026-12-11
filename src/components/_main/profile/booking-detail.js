'use client';

import React from 'react';
import { Alert, Box, Card, CardContent, CircularProgress, Divider, Grid, Stack, Typography } from '@mui/material';
import { bookingStatusLabels } from '@/lib/flight-payment-methods';

export default function BookingDetail({ id }) {
  const [booking, setBooking] = React.useState(null);
  const [error, setError] = React.useState('');
  React.useEffect(() => { fetch(`/api/account/bookings/${id}`).then(async (response) => { const result = await response.json(); if (!response.ok) throw new Error(result.error); setBooking(result.booking); }).catch((requestError) => setError(requestError.message || 'Não foi possível carregar o pedido.')); }, [id]);
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!booking) return <Box py={6} textAlign="center"><CircularProgress /></Box>;
  const legs = Array.isArray(booking.itinerary) ? booking.itinerary.flat() : [];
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
    <Typography variant="h6">Viajantes</Typography>{booking.passengers.map((passenger) => <Typography key={passenger.id}>{passenger.name.firstName} {passenger.name.lastName} · {passenger.type}</Typography>)}
    <Divider />
    <Typography variant="h6">Itinerário</Typography>{legs.map((leg, index) => <Typography key={`${leg.id || index}`}>{leg.origin?.iataCode || leg.origin?.iata_code || '—'} → {leg.destination?.iataCode || leg.destination?.iata_code || '—'} · {leg.departureAt || leg.departing_at || ''}</Typography>)}
  </Stack></CardContent></Card></Grid></Grid>;
}
