'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Alert, Button, Stack } from '@mui/material';

export default function BookingActions({ id, status, canIssue }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const actions = [];
  if (status === 'financing_pending') actions.push(['approve', 'Confirmar aprovação do banco'], ['decline', 'Registar recusa']);
  if (canIssue && ['financing_approved', 'sandbox_payment_confirmed'].includes(status)) actions.push(['issue', 'Emitir bilhete de teste']);
  if (['ticketing_pending', 'ticketing_review'].includes(status)) actions.push(['refresh', 'Consultar emissão']);

  async function update(action) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/admin/flight-bookings/${id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error);
      }
    } catch (error) {
      setError(error.message || 'Não foi possível actualizar o pedido.');
    } finally {
      router.refresh();
      setBusy(false);
    }
  }

  return (
    <Stack spacing={1} sx={{ mt: 1 }}>
      {error ? <Alert severity="error">{error}</Alert> : null}
      <Stack direction="row" flexWrap="wrap" gap={1}>
        {actions.map(([action, label]) => <Button key={action} disabled={busy} onClick={() => update(action)}>{label}</Button>)}
      </Stack>
    </Stack>
  );
}
