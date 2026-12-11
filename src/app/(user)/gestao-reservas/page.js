import { cookies } from 'next/headers';
import { redirect, notFound } from 'next/navigation';
import { Container, Stack, Typography, Card, CardContent } from '@mui/material';
import { isBookingAdmin, sessionFromToken, SESSION_COOKIE } from '@/lib/auth';
import { ensureBookingDraftSchema, ensureFlightOrderSchema } from '@/lib/db';
import { bookingStatusLabels } from '@/lib/flight-payment-methods';
import BookingActions from './booking-actions';

export default async function FlightBookingsPage() {
  const session = sessionFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session?.sub) redirect('/auth/login?redirect=%2Fgestao-reservas');
  if (!isBookingAdmin(session)) notFound();
  const db = await ensureBookingDraftSchema();
  await ensureFlightOrderSchema(db);
  const [bookings] = await db.query(`SELECT b.id, b.status, b.contact, b.currency, b.total_amount, o.duffel_id, o.expires_at
    FROM flight_booking_drafts b LEFT JOIN flight_orders o ON o.booking_id = b.id
    ORDER BY b.created_at DESC LIMIT 50`);
  return (
    <Container maxWidth="md" sx={{ py: 4 }}>
      <Typography variant="h4" component="h1" mb={3}>Gestão de reservas de voos</Typography>
      <Stack spacing={2}>
        {bookings.length === 0 ? <Typography>Ainda não existem pedidos de reserva.</Typography> : null}
        {bookings.map((booking) => {
          const contact = typeof booking.contact === 'string' ? JSON.parse(booking.contact) : booking.contact;
          return (
            <Card key={booking.id}><CardContent>
              <Typography variant="h6">Pedido {booking.id.slice(0, 8).toUpperCase()}</Typography>
              <Typography>{contact.firstName} {contact.lastName} · {contact.email} · {contact.phone}</Typography>
              <Typography>{bookingStatusLabels[booking.status] ?? booking.status} · {booking.total_amount} {booking.currency}</Typography>
              {booking.expires_at ? <Typography>Até {booking.expires_at.toLocaleString('pt-PT', { timeZone: 'Africa/Luanda' })} (Luanda)</Typography> : null}
              <BookingActions id={booking.id} status={booking.status} canIssue={Boolean(booking.duffel_id && booking.expires_at > new Date())} />
            </CardContent></Card>
          );
        })}
      </Stack>
    </Container>
  );
}
