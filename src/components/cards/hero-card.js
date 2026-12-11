import React from 'react';
import { Card, CardContent } from '@mui/material';
import FlightSearchForm from 'src/components/forms/flight-search-form';

export default function HeroCard() {
  return (
    <Card
      elevation={0}
      sx={{
        position: 'relative',
        borderRadius: { xs: 3, md: 4 },
        boxShadow: '0 8px 22px rgba(5, 25, 59, .13)',
      }}
    >
      <CardContent sx={{ p: { xs: 2, md: 2.5 } }}>
        <FlightSearchForm />
      </CardContent>
    </Card>
  );
}
