import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { SESSION_COOKIE, sessionFromToken } from '@/lib/auth';
import { ensureBookingDraftSchema, ensureFlightOrderSchema } from '@/lib/db';
import { bookingStatusLabels } from '@/lib/flight-payment-methods';
import styles from './account.module.css';

export const metadata = { title: 'Minha conta | FlySmart', robots: { index: false } };

const tabs = [
  { key: 'upcoming', label: 'Próximas', empty: 'Ainda não tem viagens próximas.' },
  { key: 'past', label: 'Passadas', empty: 'Ainda não tem viagens passadas.' },
  { key: 'cancelled', label: 'Canceladas', empty: 'Ainda não tem viagens canceladas.' },
  { key: 'inactive', label: 'Expiradas ou recusadas', empty: 'Ainda não tem viagens expiradas ou recusadas.' },
];

const cancelled = new Set(['cancelled', 'canceled', 'booking_cancelled']);
const inactive = new Set(['expired', 'hold_expired', 'offer_expired', 'payment_expired', 'declined', 'financing_declined']);
const waitingForPayment = new Set(['financing_pending', 'financing_approved', 'sandbox_reference_pending', 'awaiting_sandbox_payment']);
const dateInLuanda = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Africa/Luanda' });
const dateLabel = new Intl.DateTimeFormat('pt-PT', { dateStyle: 'medium', timeZone: 'UTC' });

function readArray(value) {
  if (typeof value !== 'string') return Array.isArray(value) ? value : [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function segmentsFrom(itinerary) {
  return readArray(itinerary).flatMap((slice) =>
    Array.isArray(slice) ? slice : Array.isArray(slice?.segments) ? slice.segments : [slice]
  ).filter((segment) => segment && typeof segment === 'object');
}

function itinerarySummary(itinerary) {
  const segments = segmentsFrom(itinerary);
  const first = segments[0];
  const outbound = readArray(itinerary)[0];
  const outboundSegments = Array.isArray(outbound) ? outbound : outbound?.segments;
  const destination = outboundSegments?.at(-1) || first;
  const last = segments.at(-1);
  return {
    origin: first?.departure_code || first?.origin?.iata_code || first?.origin?.iataCode,
    destination: destination?.arrival_code || destination?.destination?.iata_code || destination?.destination?.iataCode,
    departure: first?.departure_date || (first?.departing_at || first?.departureAt)?.slice(0, 10),
    arrival: last?.arrival_date || (last?.arriving_at || last?.arrivalAt)?.slice(0, 10) || last?.departure_date,
    airline: first?.airline || first?.marketing_carrier?.name || first?.operating_carrier?.name,
  };
}

function tripState(booking, itinerary, today, now) {
  if (cancelled.has(booking.status)) return { tab: 'cancelled', label: 'Cancelada' };
  if (inactive.has(booking.status)) return {
    tab: 'inactive', label: bookingStatusLabels[booking.status] || (booking.status === 'declined' ? 'Recusada' : 'Expirada'),
  };
  if (waitingForPayment.has(booking.status) && booking.expires_at && +new Date(booking.expires_at) <= now) {
    return { tab: 'inactive', label: 'Prazo da pré-reserva terminado' };
  }
  return {
    tab: itinerary.arrival && itinerary.arrival < today ? 'past' : 'upcoming',
    label: bookingStatusLabels[booking.status] || 'Estado em actualização',
  };
}

async function signOut() {
  'use server';
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  jar.delete('session');
  redirect('/');
}

function AccountHeader() {
  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Link href="/" className={styles.brand}>FlySmart</Link>
        <details className={styles.dropdown}>
          <summary>Minha conta <span aria-hidden="true">⌄</span></summary>
          <nav aria-label="Minha conta" className={styles.menu}>
            <Link href="/account">Minhas viagens</Link>
            <Link href="/">Pesquisar voos</Link>
            <Link href="/profile/general">Dados pessoais</Link>
            <Link href="/account?view=travelers">Viajantes das reservas</Link>
            <Link href="/contact">Ajuda</Link>
            <form action={signOut}><button type="submit">Terminar sessão</button></form>
          </nav>
        </details>
      </div>
    </header>
  );
}

export default async function AccountPage({ searchParams }) {
  const params = await searchParams;
  const tab = tabs.find(({ key }) => key === params.tab) || tabs[0];
  const travelersView = params.view === 'travelers';
  const session = sessionFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  const currentPath = travelersView ? '/account?view=travelers' : `/account?tab=${tab.key}`;
  if (!session?.sub) redirect(`/auth/login?redirect=${encodeURIComponent(currentPath)}`);
  if (params.view === 'profile') redirect('/profile/general');
  if (params.view === 'help') redirect('/contact');

  let bookings = [];
  let travelers = [];
  let loadError = false;
  try {
    const db = await ensureBookingDraftSchema();
    if (travelersView) {
      const [rows] = await db.execute('SELECT passengers FROM flight_booking_drafts WHERE customer_id = ? ORDER BY created_at DESC', [session.sub]);
      const names = new Map();
      for (const { passengers } of rows) {
        for (const passenger of readArray(passengers)) {
          const name = [passenger?.name?.firstName, passenger?.name?.lastName].filter(Boolean).join(' ').trim();
          if (name) names.set(`${name.toLocaleLowerCase()}-${passenger.dateOfBirth || ''}`, name);
        }
      }
      travelers = Array.from(names.values());
    } else {
      await ensureFlightOrderSchema(db);
      const [rows] = await db.execute(`
        SELECT b.id, b.status, b.currency, b.total_amount, b.itinerary, o.expires_at
        FROM flight_booking_drafts b LEFT JOIN flight_orders o ON o.booking_id = b.id
        WHERE b.customer_id = ? ORDER BY b.created_at DESC`, [session.sub]);
      const now = new Date();
      const today = dateInLuanda.format(now);
      bookings = rows.map((booking) => {
        const itinerary = itinerarySummary(booking.itinerary);
        return { booking, itinerary, state: tripState(booking, itinerary, today, now.getTime()) };
      }).filter(({ state }) => state.tab === tab.key);
    }
  } catch (error) {
    console.error('account-trips', error?.name || 'Error');
    loadError = true;
  }

  return (
    <main className={styles.account}>
      <AccountHeader />
      <section className={styles.content} aria-labelledby="account-title">
        <div className={styles.titleRow}>
          <h1 id="account-title">{travelersView ? 'Viajantes das reservas' : 'Minhas viagens'}</h1>
          <Link href={travelersView ? '/account' : '/'} className={styles.primary}>
            {travelersView ? 'Minhas viagens' : 'Pesquisar voos'}
          </Link>
        </div>
        {!travelersView && (
          <nav aria-label="Estado das viagens" className={styles.tabs}>
            {tabs.map(({ key, label }) => (
              <Link key={key} href={`/account?tab=${key}`} aria-current={tab.key === key ? 'page' : undefined}>
                {label}
              </Link>
            ))}
          </nav>
        )}
        <div className={styles.list}>
          {loadError ? (
            <p className={styles.card} role="alert">Não foi possível carregar os dados da conta. Tente novamente.</p>
          ) : travelersView ? (
            travelers.length ? travelers.map((name, index) => <p className={styles.card} key={index}>{name}</p>)
              : <p className={styles.card}>Ainda não tem viajantes nas suas reservas.</p>
          ) : bookings.length ? bookings.map(({ booking, itinerary, state }) => {
            const departure = Date.parse(itinerary.departure);
            const price = Number(booking.total_amount);
            return (
              <article className={`${styles.card} ${styles.trip}`} key={booking.id}>
                <div>
                  <h2>{itinerary.origin && itinerary.destination ? `${itinerary.origin} → ${itinerary.destination}` : 'Pedido de reserva'}</h2>
                  <p>{[itinerary.airline, Number.isFinite(departure) && dateLabel.format(departure)].filter(Boolean).join(' · ')}</p>
                  <p>Pedido {booking.id.slice(0, 8).toUpperCase()}</p>
                </div>
                <div className={styles.tripActions}>
                  <span className={styles.status}>{state.label}</span>
                  <strong>{Number.isFinite(price) ? price.toLocaleString('pt-PT', { style: 'currency', currency: booking.currency }) : booking.currency}</strong>
                  <Link href={`/booking/${booking.id}?tab=${tab.key}`}>Ver pedido</Link>
                </div>
              </article>
            );
          }) : <p className={styles.card}>{tab.empty}</p>}
        </div>
      </section>
    </main>
  );
}
