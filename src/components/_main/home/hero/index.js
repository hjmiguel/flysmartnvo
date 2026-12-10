'use client';

import React from 'react';
import Link from 'next/link';
import Typography from '@mui/material/Typography';
import { Stack, Grid, Box, Button, Chip } from '@mui/material';
import { MdVerifiedUser, MdHeadsetMic, MdPublic } from 'react-icons/md';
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
          py: { xs: 3, md: 6 },
          px: { xs: 2, md: 5 },
          borderRadius: { xs: 3, md: 5 },
          overflow: 'hidden',
          position: 'relative',
          background: 'linear-gradient(118deg, #061B3A 0%, #073B86 52%, #0B5ED7 100%)',
          '&:before': { content: '""', position: 'absolute', width: 420, height: 420, borderRadius: '50%', right: -180, top: -220, bgcolor: 'rgba(70, 178, 255, .16)' },
        }}
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Stack
              direction="column"
              sx={{
                position: 'relative',
                justifyContent: 'center',
                height: '100%',
                py: 7,
              }}
            >
              <Stack
                sx={{
                  position: 'relative',
                  alignItems: { md: 'start', xs: 'center' },
                  textAlign: { md: 'left', xs: 'center' },
                }}
                direction="column"
                gap={2}
              >
                <Chip label="Voos internacionais, sem complicações" size="small" sx={{ color: 'white', bgcolor: 'rgba(255,255,255,.12)', fontWeight: 700 }} />
                <Typography
                  variant="h1"
                  component="h1"
                  color="common.white"
                  lineHeight={1}
                >
                  Viaje melhor. Comece aqui.
                </Typography>
                <Typography
                  variant="subtitle1"
                  fontWeight={400}
                  color="rgba(255,255,255,.78)"
                  maxWidth={560}
                >
                  Compare voos, horários e tarifas num só lugar. A FlySmart ajuda-o a encontrar a opção certa para a sua próxima viagem.
                </Typography>
                <Stack
                  direction="row"
                  spacing={2}
                  alignItems="center"
                  sx={{
                    a: {
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1,
                      textDecoration: 'none',
                    },
                  }}
                >
                  <Button variant="contained" color="secondary" size="large" component={Link} href="#pesquisar">Procurar voos</Button>
                  <Button variant="text" size="large" component={Link} href="/contact" sx={{ color: 'common.white' }}>Falar com um especialista</Button>
                </Stack>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} mt={1} color="rgba(255,255,255,.82)">
                  <Stack direction="row" spacing={0.7} alignItems="center"><MdVerifiedUser /> <Typography variant="caption">Tarifas transparentes</Typography></Stack>
                  <Stack direction="row" spacing={0.7} alignItems="center"><MdHeadsetMic /> <Typography variant="caption">Apoio antes e depois da reserva</Typography></Stack>
                  <Stack direction="row" spacing={0.7} alignItems="center"><MdPublic /> <Typography variant="caption">Centenas de rotas globais</Typography></Stack>
                </Stack>
              </Stack>
            </Stack>
          </Grid>
          <Grid id="pesquisar" size={{ xs: 12, md: 6 }}>
            <HeroSearch />
          </Grid>
        </Grid>
      </Box>
      <FeaturedPartners data={data} />
    </Box>
  );
}
