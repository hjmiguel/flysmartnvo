import React from 'react';
import { Box } from '@mui/material';
import BookingDetail from '@/components/_main/profile/booking-detail';

export default async function Invoice({ params }) {
  const { id } = await params;
  return (
    <Box my={4}>
      <BookingDetail id={id} />
    </Box>
  );
}
