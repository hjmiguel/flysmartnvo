import React from 'react';
import { Card, CardContent, Typography, Stack } from '@mui/material';
import FlightSearchForm from 'src/components/forms/flight-search-form';

export default function HeroCard() {
  return (
    <Card
      elevation={0}
      sx={{
        position: 'static',
        pt: 3,
        borderRadius: 4,
        boxShadow: '0 24px 60px rgba(0, 22, 61, .24)',
      }}
    >
      <CardContent sx={{ p: { xs: 2, md: 3 } }}>
        <Stack spacing={0.4} mb={2.5}>
          <Typography variant="h5">Encontre o seu voo</Typography>
          <Typography variant="body2" color="text.secondary">Pesquise rotas, compare opções e avance quando estiver pronto.</Typography>
        </Stack>
        <FlightSearchForm />
      </CardContent>
    </Card>
  );
}
