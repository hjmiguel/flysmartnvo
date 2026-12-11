'use client';

import React from 'react';
import { Alert, Box, Button, Card, CardContent, Checkbox, CircularProgress, FormControlLabel, Divider, Grid, Stack, Typography } from '@mui/material';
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

const formatLuanda = (timestamp) => new Date(timestamp).toLocaleString('pt-PT', { timeZone: 'Africa/Luanda' });

export default function BookingDetail({ id }) {
  const [booking, setBooking] = React.useState(null);
  const [refreshKey, setRefreshKey] = React.useState(0);
  const [acceptFee, setAcceptFee] = React.useState(false);
  const [referenceBusy, setReferenceBusy] = React.useState(false);
  const [referenceError, setReferenceError] = React.useState('');
  const [copyMessage, setCopyMessage] = React.useState('');
  const [error, setError] = React.useState('');
  React.useEffect(() => {
    let active = true;
    let refresh;
    const load = async () => {
      try {
        const response = await fetch(`/api/account/bookings/${id}`, { cache: 'no-store' });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        if (!active) return;
        setBooking(result.booking);
        setError('');
        if (['hold_preparing', 'financing_pending', 'financing_approved', 'sandbox_reference_pending', 'awaiting_sandbox_payment', 'sandbox_payment_confirmed', 'ticketing_pending'].includes(result.booking.status)) {
          refresh = setTimeout(load, 15_000);
        }
      } catch (requestError) {
        if (active) setError(requestError.message || 'Não foi possível carregar o pedido.');
      }
    };
    load();
    return () => { active = false; clearTimeout(refresh); };
  }, [id, refreshKey]);

  async function requestReference(action) {
    setReferenceBusy(true);
    setReferenceError('');
    try {
      const response = await fetch(`/api/account/bookings/${id}/payment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, acceptNonRefundable: acceptFee }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setRefreshKey((key) => key + 1);
    } catch (error) {
      setReferenceError(error.message || 'Não foi possível preparar a referência.');
    } finally {
      setReferenceBusy(false);
    }
  }
  if (error) return <Alert severity="error">{error}</Alert>;
  if (!booking) return <Box py={6} textAlign="center"><CircularProgress /></Box>;
  const slices = (Array.isArray(booking.itinerary) ? booking.itinerary : [])
    .map((slice) => Array.isArray(slice) ? slice : Array.isArray(slice?.segments) ? slice.segments : [slice])
    .map((slice) => slice.filter((segment) => segment && typeof segment === 'object'))
    .filter((slice) => slice.length > 0);
  const payment = booking.payment;
  const extension = booking.extension;
  const extensionReference = extension?.status === 'pending' && extension.reference && Date.parse(extension.expiresAt) > Date.now();
  const issued = booking.status === 'ticket_issued';
  const holdExpired = booking.holdExpiresAt && Date.parse(booking.holdExpiresAt) <= Date.now();
  const expired = payment && Date.parse(payment.expiresAt) <= Date.now();
  return <Grid container justifyContent="center"><Grid size={{ xs: 12, md: 9 }}><Card><CardContent><Stack spacing={3}>
    <Typography variant="h5">Pedido de reserva {booking.id.slice(0, 8).toUpperCase()}</Typography>
    <Alert severity="info">{expired ? 'Referência de teste expirada' : bookingStatusLabels[booking.status] ?? booking.status}.</Alert>
    {booking.status === 'financing_pending' ? <Typography>O pedido foi registado para análise. Consulte esta página para acompanhar a decisão.</Typography> : null}
    {booking.holdExpiresAt && !issued ? <Stack spacing={1}>
      <Typography>{holdExpired ? 'O prazo da pré-reserva terminou.' : `Pré-reserva até ${formatLuanda(booking.holdExpiresAt)} (Luanda).`}</Typography>
      <Typography>{booking.priceExpiresAt && Date.parse(booking.priceExpiresAt) > Date.now()
        ? `Preço garantido até ${formatLuanda(booking.priceExpiresAt)} (Luanda).`
        : 'O preço precisa de ser confirmado antes da emissão.'}</Typography>
      {holdExpired ? <Typography><a href="/">Pesquisar outro voo</a></Typography> : null}
    </Stack> : null}
    {referenceError ? <Alert severity="error">{referenceError}</Alert> : null}
    {booking.status === 'sandbox_reference_pending' ? <Button variant="outlined" loading={referenceBusy} onClick={() => requestReference('fare')}>Actualizar referência do voo</Button> : null}
    {booking.canExtend && !extensionReference && extension?.status !== 'review' ? <Stack spacing={1}>
      <Typography variant="h6">Estender a pré-reserva até 40 horas</Typography>
      <FormControlLabel control={<Checkbox checked={acceptFee} onChange={(event) => setAcceptFee(event.target.checked)} />} label="Aceito a taxa não reembolsável de 30.000 Kz." />
      <Button variant="outlined" loading={referenceBusy} disabled={!acceptFee} onClick={() => requestReference('extension')}>Gerar referência de teste para a taxa</Button>
    </Stack> : null}
    {extensionReference ? <Alert severity="info">
      <Typography fontWeight={700}>Taxa de extensão · Referência de teste</Typography>
      <Typography>Entidade {extension.entity} · Referência {extension.reference} · 30.000 Kz</Typography>
      <Typography>Válida até {formatLuanda(extension.expiresAt)} (Luanda). A extensão é activada após a confirmação do pagamento.</Typography>
    </Alert> : null}
    {extension?.status === 'confirmed' ? <Alert severity="success">Taxa de extensão confirmada.</Alert> : null}
    {extension?.status === 'review' ? <Alert severity="warning">O pagamento da extensão está em revisão.</Alert> : null}
    {issued ? <Alert severity="success">
      <Typography>Localizador da companhia {booking.bookingReference}</Typography>
      {booking.tickets?.map((ticket) => <Typography key={ticket}>Bilhete electrónico {ticket}</Typography>)}
    </Alert> : null}
    {payment && !expired ? <Alert severity="info">
      <Typography fontWeight={700}>Multicaixa por referência · Teste</Typography>
      <Typography>Entidade {payment.entity} · Referência {payment.reference}</Typography>
      <Button size="small" onClick={async () => {
        try {
          await navigator.clipboard.writeText(`Entidade ${payment.entity} · Referência ${payment.reference} · ${payment.amount} Kz`);
          setCopyMessage('Dados de pagamento copiados.');
        } catch {
          setCopyMessage('Seleccione os dados de pagamento para copiar.');
        }
      }}>Copiar dados de pagamento</Button>
      {copyMessage ? <Typography role="status">{copyMessage}</Typography> : null}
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
