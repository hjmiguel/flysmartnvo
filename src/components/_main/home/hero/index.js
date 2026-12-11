'use client';

import React from 'react';
import Link from 'next/link';
import Typography from '@mui/material/Typography';
import { Stack, Box } from '@mui/material';
import dynamic from 'next/dynamic';
import FeaturedPartners from 'src/components/_main/home/featured-partners';
import FlightSearchSkeleton from '@/components/skeletons/home/flight-search-skeleton';

const HeroSearch = dynamic(
  () => import('src/components/_main/home/hero/hero-search'),
  {
    loading: () => <FlightSearchSkeleton />,
  }
);

export default function Hero({ data }) {
  return (
    <Box>
      <Box
        sx={{
          pt: { xs: 4, md: 6 },
          pb: { xs: 14, md: 18 },
          px: { xs: 2, md: 5 },
          mb: { xs: -10, md: -13 },
          position: 'relative',
          bgcolor: '#03091c',
        }}
      >
        <Stack spacing={1} position="relative">
          <Typography variant="h1" component="h1" color="common.white" lineHeight={1.08}>Encontre o seu voo</Typography>
          <Typography variant="subtitle1" color="rgba(255,255,255,.88)">Compare horários, preços e condições para a sua viagem.</Typography>
        </Stack>
      </Box>
      <Box id="pesquisar" sx={{ position: 'relative', px: { xs: 1, md: 3 } }}><HeroSearch /></Box>
      <FeaturedPartners data={data} />
    </Box>
  );
}
