'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Alert, Box, Button, Card, Checkbox, CircularProgress, FormControlLabel, Grid, Stack, Typography } from '@mui/material';
import { bookingStatusLabels } from '@/lib/flight-payment-methods';

const cabinLabels = { economy: 'Económica', premium_economy: 'Económica premium', business: 'Executiva', first: 'Primeira classe' };
const travellerLabels = { adult: 'Adulto', child: 'Criança', children: 'Criança', infant: 'Bebé', infant_without_seat: 'Bebé sem lugar' };
const refreshable = new Set(['hold_preparing', 'financing_pending', 'financing_approved', 'sandbox_reference_pending', 'awaiting_sandbox_payment', 'sandbox_payment_confirmed', 'ticketing_pending']);
const panel = { border: 1, borderColor: '#e2e8f0', borderRadius: 3, p: 2 };
const formatLuanda = (timestamp) => new Date(timestamp).toLocaleString('pt-PT', { timeZone: 'Africa/Luanda' });
const amount = (value, currency) => Number(value).toLocaleString('pt-PT', { style: 'currency', currency });

function schedule(date, time, timestamp) {
  const day = date || timestamp?.slice(0, 10);
  const clock = (time || timestamp?.slice(11, 16) || '').slice(0, 5);
  return [day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day.split('-').reverse().join('/') : null, clock].filter(Boolean).join(' às ');
}

function airport(segment, direction) {
  const departure = direction === 'departure';
  const place = segment[departure ? 'origin' : 'destination'];
  return {
    code: segment[`${direction}_code`] || place?.iata_code || place?.iataCode,
    name: segment[`${direction}_airport`] || place?.name,
    terminal: segment[`${direction}_terminal`] || segment[departure ? 'origin_terminal' : 'destination_terminal'],
    time: schedule(segment[`${direction}_date`], segment[`${direction}_time`],
      departure ? segment.departing_at || segment.departureAt : segment.arriving_at || segment.arrivalAt),
  };
}

function durationLabel(value) {
  const parts = typeof value === 'string' && value.match(/^P(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!parts) return '';
  const hours = Number(parts[1] || 0) * 24 + Number(parts[2] || 0);
  const minutes = Number(parts[3] || 0);
  return [hours && `${hours} h`, minutes && `${minutes} min`].filter(Boolean).join(' ');
}

function Fact({ title, children }) {
  return <Box>
    <Typography component="dt" variant="body2" sx={{ color: '#475569' }}>{title}</Typography>
    <Box component="dd" sx={{ m: 0, mt: 0.5, overflowWrap: 'anywhere' }}>{children}</Box>
  </Box>;
}

function FlightTime({ title, place }) {
  return <Fact title={title}>
    <Typography fontWeight={600}>{[place.code, place.name].filter(Boolean).join(' · ') || 'Aeroporto por confirmar'}</Typography>
    <Typography variant="body2">{place.time || 'Horário por confirmar'}</Typography>
    {place.terminal && <Typography variant="body2" color="text.secondary">Terminal {place.terminal}</Typography>}
  </Fact>;
}

function TripSegment({ segment, previous }) {
  const origin = airport(segment, 'departure');
  const destination = airport(segment, 'arrival');
  const connection = previous && airport(previous, 'arrival');
  const carrier = segment.marketing_carrier || segment.operating_carrier;
  const code = (segment.img === 'XX' ? null : segment.img) || carrier?.iata_code;
  const number = segment.flight_no || segment.marketing_carrier_flight_number || segment.operating_carrier_flight_number;
  const flight = number && [code && !String(number).startsWith(code) ? code : null, number].filter(Boolean).join(' ');
  const details = [
    segment.operating_airline || segment.operating_carrier?.name || segment.airline || carrier?.name,
    flight && `Voo ${flight}`, cabinLabels[segment.class],
  ].filter(Boolean);
  return <Box component="li" sx={{ p: 2, '&:not(:first-of-type)': { borderTop: '1px solid #e2e8f0' } }}>
    {connection?.code && origin.code && (
      <Typography variant="body2" sx={{ bgcolor: '#eff6ff', color: '#1e3a8a', p: 1, borderRadius: 1, mb: 1.5 }}>
        {connection.code === origin.code
          ? `Ligação em ${origin.name || origin.code}`
          : `Mudança de aeroporto · ${connection.code} → ${origin.code}`}
      </Typography>
    )}
    {details.length > 0 && <Typography variant="body2" fontWeight={600} mb={1.5}>{details.join(' · ')}</Typography>}
    <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, m: 0 }}>
      <FlightTime title="Partida" place={origin} />
      <FlightTime title="Chegada" place={destination} />
    </Box>
    {Array.isArray(segment.stops) && segment.stops.map((stop, index) => {
      const label = [stop?.name || stop?.airport?.name, stop?.code || stop?.airport?.iata_code].filter(Boolean).join(' · ');
      return label && <Typography key={index} variant="body2" color="text.secondary" mt={1}>Paragem intermédia em {label}</Typography>;
    })}
    {Number.isInteger(segment.baggage) && segment.baggage >= 0 && (
      <Typography variant="body2" color="text.secondary" mt={1}>Bagagem de porão indicada na oferta: {segment.baggage} {segment.baggage === 1 ? 'peça' : 'peças'}</Typography>
    )}
  </Box>;
}

function TripItinerary({ itinerary }) {
  const slices = (Array.isArray(itinerary) ? itinerary : []).map((slice) => ({
    duration: slice?.duration,
    segments: (Array.isArray(slice) ? slice : Array.isArray(slice?.segments) ? slice.segments : [slice])
      .filter((segment) => segment && typeof segment === 'object'),
  })).filter(({ segments }) => segments.length);
  return <Stack component="section" aria-labelledby="trip-itinerary" spacing={2}>
    <Typography component="h2" id="trip-itinerary" variant="h6" fontWeight={700}>Itinerário</Typography>
    <Typography variant="body2" color="text.secondary">
      {slices.length ? 'Os horários são locais em cada aeroporto.' : 'Os detalhes do itinerário ainda não estão disponíveis.'}
    </Typography>
    {slices.map(({ duration, segments }, index) => {
      const origin = airport(segments[0], 'departure').code;
      const destination = airport(segments.at(-1), 'arrival').code;
      const connections = segments.length - 1;
      const routeName = index === 0 ? 'Ida' : index === 1 ? 'Regresso' : `Trajecto ${index + 1}`;
      const stops = segments.reduce((count, segment) => count + (Array.isArray(segment.stops) ? segment.stops.length : 0), 0);
      const notes = [connections ? `${connections} ${connections === 1 ? 'ligação' : 'ligações'}` : null,
        stops ? `${stops} ${stops === 1 ? 'paragem intermédia' : 'paragens intermédias'}` : null].filter(Boolean);
      const timing = durationLabel(duration || segments[0].total_duration);
      return <Box component="article" key={index} sx={{ ...panel, p: 0, overflow: 'hidden' }}>
        <Box component="header" sx={{ bgcolor: '#f8fafc', p: 2 }}>
          <Typography component="h3" fontWeight={700}>{routeName}{origin && destination ? ` · ${origin} → ${destination}` : ''}</Typography>
          <Typography variant="body2" color="text.secondary">{[notes.join(' · ') || 'Voo directo', timing].filter(Boolean).join(' · ')}</Typography>
        </Box>
        <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none' }}>
          {segments.map((segment, i) => <TripSegment key={`${segment.id || 'segment'}-${i}`} segment={segment} previous={segments[i - 1]} />)}
        </Box>
      </Box>;
    })}
  </Stack>;
}

function paymentLabel(booking, expired) {
  if (expired) return 'Referência de teste expirada';
  if (booking.paymentConfirmed) return 'Pagamento Multicaixa de teste confirmado';
  if (booking.paymentMethod === 'financing') {
    if (booking.status === 'financing_pending') return 'Financiamento em análise';
    if (booking.status === 'financing_declined') return 'Financiamento recusado';
    return 'Financiamento aprovado';
  }
  if (booking.paymentMethod === 'multicaixa') return bookingStatusLabels[booking.status] || 'Pagamento por confirmar';
  return 'Pagamento por confirmar';
}

function Ticket({ booking }) {
  if (booking.status !== 'ticket_issued') return null;
  const tickets = Array.isArray(booking.tickets) ? booking.tickets.filter(Boolean) : [];
  return <Stack component="section" aria-labelledby="ticket-title" spacing={1.5} sx={{ ...panel, bgcolor: '#f0fdf4', borderColor: '#bbf7d0' }}>
    <Typography component="h2" id="ticket-title" variant="h6" fontWeight={700}>Bilhete de teste emitido</Typography>
    <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, m: 0 }}>
      {booking.bookingReference && <Fact title="Localizador da companhia"><strong>{booking.bookingReference}</strong></Fact>}
      {tickets.length > 0 && <Fact title={tickets.length === 1 ? 'Bilhete electrónico' : 'Bilhetes electrónicos'}>
        {tickets.map((ticket) => <Typography key={ticket} fontWeight={600}>{ticket}</Typography>)}
      </Fact>}
    </Box>
    {!tickets.length && <Typography>O número do bilhete ainda não está disponível.</Typography>}
    {tickets.length > 0 && (
      <Box><Button href={`/api/account/bookings/${booking.id}/ticket`} download variant="contained">Descarregar bilhete</Button></Box>
    )}
  </Stack>;
}

export default function BookingDetail({ id, backUrl = '/account?tab=upcoming' }) {
  const [booking, setBooking] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [acceptFee, setAcceptFee] = useState(false);
  const [referenceBusy, setReferenceBusy] = useState(false);
  const [referenceError, setReferenceError] = useState('');
  const [copyMessage, setCopyMessage] = useState('');
  const [visibleReference, setVisibleReference] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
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
        if (refreshable.has(result.booking.status)) refresh = setTimeout(load, 15_000);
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
    } catch (requestError) {
      setReferenceError(requestError.message || 'Não foi possível preparar a referência.');
    } finally {
      setReferenceBusy(false);
    }
  }

  async function copyPayment(payment) {
    try {
      await navigator.clipboard.writeText(`Entidade ${payment.entity} · Referência ${payment.reference} · ${payment.amount} Kz`);
      setCopyMessage('Dados de pagamento copiados.');
    } catch {
      setCopyMessage('Seleccione os dados de pagamento para copiar.');
    }
  }

  const payment = booking?.payment;
  const extension = booking?.extension;
  const now = Date.now();
  const issued = booking?.status === 'ticket_issued';
  const holdExpired = booking?.holdExpiresAt && Date.parse(booking.holdExpiresAt) <= now;
  const expired = payment && Date.parse(payment.expiresAt) <= now;
  const showReference = Boolean(payment && visibleReference === payment.reference);
  const extensionReference = extension?.status === 'pending' && extension?.reference && Date.parse(extension.expiresAt) > now;

  return (
    <Card component="section" sx={{ maxWidth: 740, mx: 'auto', p: { xs: 2, sm: 3.5 }, borderRadius: 4, bgcolor: '#fff' }}>
      <Stack spacing={3}>
        <Stack direction="row" flexWrap="wrap" gap={2}>
          <Link href={backUrl}>← Minhas viagens</Link>
          <Link href="/">Nova pesquisa</Link>
        </Stack>
        {error ? <Alert severity="error">{error}</Alert> : !booking ? (
          <Stack alignItems="center" spacing={1} py={3} role="status"><CircularProgress size={24} /><Typography>A carregar a reserva…</Typography></Stack>
        ) : <>
          <Box>
            <Typography component="h1" variant="h4" fontWeight={700}>Pedido de reserva {booking.id.slice(0, 8).toUpperCase()}</Typography>
            {(issued || booking.paymentMethod === 'multicaixa') && <Typography variant="body2" sx={{ mt: 1, color: '#92400e' }}>Ambiente de teste</Typography>}
          </Box>
          <Grid component="dl" container spacing={2} sx={{ ...panel, bgcolor: '#f8fafc', m: 0 }}>
            <Grid size={{ xs: 12, sm: 6 }}><Fact title="Estado da reserva"><strong>{bookingStatusLabels[booking.status] || 'Estado em actualização'}</strong></Fact></Grid>
            <Grid size={{ xs: 12, sm: 6 }}><Fact title="Total da viagem">{amount(booking.totalAmount, booking.currency)}</Fact></Grid>
            {booking.contact && <Grid size={{ xs: 12, sm: 6 }}><Fact title="Contacto">
              <Typography>{[booking.contact.firstName, booking.contact.lastName].filter(Boolean).join(' ')}</Typography>
              <Typography variant="body2">{[booking.contact.email, booking.contact.phone].filter(Boolean).join(' · ')}</Typography>
            </Fact></Grid>}
            <Grid size={{ xs: 12, sm: 6 }}><Fact title="Viajantes">
              {Array.isArray(booking.passengers) && booking.passengers.map((passenger, index) => <Typography key={passenger.id || index}>
                {[passenger.name?.firstName, passenger.name?.lastName].filter(Boolean).join(' ')}
                {travellerLabels[passenger.type] && ` · ${travellerLabels[passenger.type]}`}
              </Typography>)}
            </Fact></Grid>
          </Grid>
          <Stack component="section" aria-labelledby="payment-title" spacing={1.5} sx={panel}>
            <Typography component="h2" id="payment-title" variant="h6" fontWeight={700}>Estado do pagamento</Typography>
            <Typography fontWeight={600} role="status">{paymentLabel(booking, expired)}</Typography>
            {booking.paymentConfirmed && (
              <Alert severity="success">
                {issued ? 'O bilhete está disponível neste pedido.' : 'O pagamento foi recebido. O bilhete fica disponível depois da emissão.'}
              </Alert>
            )}
            {expired && (
              <Alert severity="warning">
                O prazo desta referência terminou.
                <Button component={Link} href="/" size="small" sx={{ ml: 1 }}>Pesquisar outro voo</Button>
              </Alert>
            )}
            {booking.status === 'financing_pending' && <Typography variant="body2">O pedido foi registado para análise. Consulte esta página para acompanhar a decisão.</Typography>}
            {booking.holdExpiresAt && !issued && <>
              <Typography variant="body2">{holdExpired ? 'O prazo da pré-reserva terminou.' : `Pré-reserva até ${formatLuanda(booking.holdExpiresAt)} (Luanda).`}</Typography>
              {!holdExpired && <Typography variant="body2">{Date.parse(booking.priceExpiresAt) > now
                ? `Preço garantido até ${formatLuanda(booking.priceExpiresAt)} (Luanda).`
                : 'O preço precisa de ser confirmado antes da emissão.'}</Typography>}
            </>}
            {referenceError && <Alert severity="error">{referenceError}</Alert>}
            {booking.status === 'sandbox_reference_pending' && !holdExpired && (
              <Button variant="outlined" loading={referenceBusy} onClick={() => requestReference('fare')}>Actualizar referência do voo</Button>
            )}
            {payment && !expired && (
              <Stack spacing={2} sx={{ ...panel, borderColor: '#bfdbfe', bgcolor: '#eff6ff' }}>
                <Box>
                  <Typography component="h3" fontWeight={700}>Multicaixa por referência</Typography>
                  <Typography variant="body2" color="text.secondary">Ambiente de teste da ProxyPay</Typography>
                </Box>
                <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, m: 0 }}>
                  <Fact title="Valor a pagar"><strong>{amount(payment.amount, 'AOA')}</strong></Fact>
                  <Fact title="Prazo de pagamento"><time dateTime={payment.expiresAt}>{formatLuanda(payment.expiresAt)} (Luanda)</time></Fact>
                </Box>
                <Typography variant="body2">
                  No Multicaixa Express ou num ATM, escolha <strong>Pagamentos → Pagamento por referência</strong> e introduza a entidade, a referência e o valor.
                  Na demo, o pagamento é simulado na ProxyPay Sandbox.
                </Typography>
                <Stack direction="row" flexWrap="wrap" gap={1}>
                  <Button variant="contained" aria-expanded={showReference} aria-controls="multicaixa-reference"
                    onClick={() => {
                      setVisibleReference(showReference ? null : payment.reference);
                      setCopyMessage('');
                    }}>
                    {showReference ? 'Ocultar referência de pagamento' : 'Ver referência de pagamento'}
                  </Button>
                  <Button variant="outlined" onClick={() => setRefreshKey((key) => key + 1)}>Verificar pagamento</Button>
                </Stack>
                <Box id="multicaixa-reference" hidden={!showReference}>
                  {showReference && (
                    <Stack spacing={1.5} sx={{ ...panel, bgcolor: '#fff' }}>
                      <Box component="dl" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2, m: 0 }}>
                        <Fact title="Entidade"><strong>{payment.entity}</strong></Fact>
                        <Fact title="Referência"><strong>{payment.reference}</strong></Fact>
                      </Box>
                      <Box><Button size="small" onClick={() => copyPayment(payment)}>Copiar dados de pagamento</Button></Box>
                      {copyMessage && <Typography role="status">{copyMessage}</Typography>}
                    </Stack>
                  )}
                </Box>
                <Typography variant="body2" color="text.secondary">
                  Quando a ProxyPay confirmar o pagamento, o estado é actualizado nesta página.
                </Typography>
              </Stack>
            )}
            {booking.canExtend && !extensionReference && extension?.status !== 'review' && <>
              <Typography component="h3" fontWeight={700}>Estender a pré-reserva até 40 horas</Typography>
              <FormControlLabel control={<Checkbox checked={acceptFee} onChange={(event) => setAcceptFee(event.target.checked)} />} label="Aceito a taxa não reembolsável de 30.000 Kz." />
              <Button variant="outlined" loading={referenceBusy} disabled={!acceptFee} onClick={() => requestReference('extension')}>Gerar referência de teste para a taxa</Button>
            </>}
            {extensionReference && <Alert severity="info">
              <Typography fontWeight={700}>Taxa de extensão · Referência de teste</Typography>
              <Typography>Entidade {extension.entity} · Referência {extension.reference} · 30.000 Kz</Typography>
              <Typography>Válida até {formatLuanda(extension.expiresAt)} (Luanda). A extensão é activada após a confirmação do pagamento.</Typography>
            </Alert>}
            {extension?.status === 'confirmed' && <Alert severity="success">Taxa de extensão confirmada.</Alert>}
            {extension?.status === 'review' && <Alert severity="warning">O pagamento da extensão está em revisão.</Alert>}
          </Stack>
          <Ticket booking={booking} />
          <TripItinerary itinerary={booking.itinerary} />
          {booking.conditions && (
            <Stack component="section" aria-labelledby="fare-title" spacing={1.5} sx={panel}>
              <Typography component="h2" id="fare-title" variant="h6" fontWeight={700}>Condições da tarifa</Typography>
              {!booking.conditions.confirmed && <Typography variant="body2" color="text.secondary">Informação da oferta guardada, quando disponível.</Typography>}
              <Stack component="dl" spacing={1.25} sx={{ m: 0 }}>
                {booking.conditions.fare.map(({ label, description }) => <Fact key={label} title={label}>{description}</Fact>)}
                {booking.conditions.baggage.map(({ label, description }, index) => <Fact key={index} title={`Bagagem · ${label}`}>{description}</Fact>)}
              </Stack>
              {booking.conditions.notes.map((note) => <Typography key={note} variant="body2" color="text.secondary">{note}</Typography>)}
            </Stack>
          )}
        </>}
      </Stack>
    </Card>
  );
}
