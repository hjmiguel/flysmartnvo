'use client';

import React from 'react';
import { Card, CardContent, CardHeader, Stack, Divider, Typography, Box, Chip } from '@mui/material';

function formatTime(value) {
  return value ? value.slice(0, 5) : '—';
}

function formatDate(value) {
  if (!value) return '';
  return new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(`${value}T12:00:00`));
}

function formatDuration(value) {
  const hours = value?.match(/(\d+)H/)?.[1] || '0';
  const minutes = value?.match(/(\d+)M/)?.[1] || '0';
  return `${hours}h ${minutes.padStart(2, '0')}m`;
}

export default function FlightDetails({ data }) {
  const slices = Array.isArray(data?.itinerary) ? data.itinerary : [];
  const travelers = Array.isArray(data?.travelers) ? data.travelers : [];
  const travelerTotal = travelers.length;
  const baggage = slices.flat().map((segment) => segment.baggage).filter((value) => Number.isFinite(value));
  const checkedBags = baggage.length ? Math.min(...baggage) : null;

  return (
    <Card sx={{ position: 'sticky', top: 40, borderRadius: 3, boxShadow: 4 }}>
      <CardHeader title="Resumo da reserva" subheader="Confirme os dados reais do voo seleccionado" sx={{ pb: 1 }} />
      <CardContent>
        {slices.length ? (
          <Stack spacing={2}>
            {slices.map((slice, index) => {
              const first = slice[0];
              const last = slice.at(-1);
              if (!first || !last) return null;
              return (
                <Box key={`${first.id}-${index}`} sx={{ p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                    <Typography variant="subtitle2" fontWeight={800}>{index === 0 ? 'Ida' : 'Volta'}</Typography>
                    <Typography variant="caption" color="text.secondary">{formatDate(first.departure_date)}</Typography>
                  </Stack>
                  <Typography variant="h6">{first.departure_code} <Box component="span" color="text.secondary">→</Box> {last.arrival_code}</Typography>
                  <Stack direction="row" justifyContent="space-between" alignItems="end" mt={1}>
                    <Box><Typography fontWeight={800}>{formatTime(first.departure_time)}</Typography><Typography variant="caption" color="text.secondary">{first.departure_airport}</Typography></Box>
                    <Typography variant="caption" color="text.secondary">{formatDuration(first.total_duration)}</Typography>
                    <Box textAlign="right"><Typography fontWeight={800}>{formatTime(last.arrival_time)}</Typography><Typography variant="caption" color="text.secondary">{last.arrival_airport}</Typography></Box>
                  </Stack>
                  <Typography variant="body2" mt={1.25}>{first.airline} · {first.img}{first.flight_no ? ` ${first.flight_no}` : ''} · {first.class}</Typography>
                  {slice.length > 1 ? <Typography variant="caption" color="text.secondary">{slice.length - 1} escala{slice.length > 2 ? 's' : ''}</Typography> : null}
                </Box>
              );
            })}
          </Stack>
        ) : <Typography variant="body2" color="text.secondary">Seleccione um voo nos resultados para ver os detalhes.</Typography>}

        <Divider sx={{ my: 2.5 }} />
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography variant="subtitle2">Viajantes</Typography>
          <Chip size="small" label={`${travelerTotal || 0} ${travelerTotal === 1 ? 'viajante' : 'viajantes'}`} />
        </Stack>
        <Stack direction="row" justifyContent="space-between" alignItems="center" mt={1}>
          <Typography variant="subtitle2">Bagagem de porão</Typography>
          <Typography variant="body2" color="text.secondary">{checkedBags === null ? 'Confirmar com a companhia' : `${checkedBags} incluída`}</Typography>
        </Stack>

        <Box sx={{ mt: 2.5, p: 2, borderRadius: 2, backgroundColor: 'action.selected' }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center">
            <Typography variant="h6">Total</Typography>
            <Typography variant="h5" color="primary.main">{data?.currency || '—'} {data?.price || '—'}</Typography>
          </Stack>
          <Typography variant="caption" color="text.secondary">Preço total da oferta seleccionada, sujeito a revalidação antes da reserva.</Typography>
        </Box>
      </CardContent>
    </Card>
  );
}
