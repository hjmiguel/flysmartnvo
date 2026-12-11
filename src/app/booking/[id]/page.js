import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Box } from '@mui/material';
import { SESSION_COOKIE, sessionFromToken } from '@/lib/auth';
import BookingDetail from '@/components/_main/profile/booking-detail';

export const metadata = { title: 'Detalhes da viagem | FlySmart', robots: { index: false } };

export default async function TripPage({ params, searchParams }) {
  const { id } = await params;
  const { tab } = await searchParams;
  const activeTab = ['upcoming', 'past', 'cancelled', 'inactive'].includes(tab) ? tab : 'upcoming';
  const session = sessionFromToken((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session?.sub) {
    const path = `/booking/${encodeURIComponent(id)}?tab=${activeTab}`;
    redirect(`/auth/login?redirect=${encodeURIComponent(path)}`);
  }

  return (
    <Box component="main" sx={{ minHeight: '100vh', py: { xs: 2, sm: 3 }, px: 2, bgcolor: '#f8fafc' }}>
      <BookingDetail id={id} backUrl={`/account?tab=${activeTab}`} />
    </Box>
  );
}
