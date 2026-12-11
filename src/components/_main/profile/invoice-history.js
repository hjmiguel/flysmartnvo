'use client';

import React from 'react';
import Link from 'next/link';
import { Alert, Box, Button, Card, CardContent, CircularProgress, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { bookingStatusLabels } from '@/lib/flight-payment-methods';

export default function InvoiceHistory() {
  const [bookings, setBookings] = React.useState([]);
  const [error, setError] = React.useState('');
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    fetch('/api/account/bookings')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        setBookings(result.bookings || []);
      })
      .catch((requestError) => setError(requestError.message || 'Não foi possível carregar as reservas.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <Box py={6} textAlign="center"><CircularProgress /></Box>;
  if (error) return <Alert severity="error" sx={{ mt: 3 }}>{error}</Alert>;
  if (!bookings.length) return <Card sx={{ mt: 3 }}><CardContent><Typography variant="h6">Ainda não tem pedidos de reserva.</Typography><Typography color="text.secondary">Quando selecionar um voo e concluir os dados dos viajantes, o pedido aparecerá aqui.</Typography></CardContent></Card>;

  return <Card sx={{ mt: 3 }}><CardContent><Table><TableHead><TableRow><TableCell>Referência</TableCell><TableCell>Data</TableCell><TableCell>Estado</TableCell><TableCell>Valor</TableCell><TableCell align="right">Detalhe</TableCell></TableRow></TableHead><TableBody>{bookings.map((item) => <TableRow key={item.id}><TableCell>{item.id.slice(0, 8).toUpperCase()}</TableCell><TableCell>{new Date(item.createdAt).toLocaleDateString('pt-PT')}</TableCell><TableCell>{bookingStatusLabels[item.status] ?? item.status}</TableCell><TableCell>{item.currency} {item.totalAmount}</TableCell><TableCell align="right"><Button component={Link} href={`/invoice/${item.id}`} size="small">Ver pedido</Button></TableCell></TableRow>)}</TableBody></Table></CardContent></Card>;
}
