'use client';

import React from 'react';
import Link from 'next/link';
import dayjs from 'dayjs';
import { Typography, Grid, Box, Stack, Card, CardActionArea } from '@mui/material';

const airlines = [
  ['DT', 'TAAG Angola Airlines'], ['TP', 'TAP Air Portugal'], ['EK', 'Emirates'], ['AF', 'Air France'],
  ['LH', 'Lufthansa'], ['QR', 'Qatar Airways'], ['ET', 'Ethiopian Airlines'], ['TK', 'Turkish Airlines'],
];

const destinations = [
  ['Lisboa', 'LIS', 'lisboa', 'https://konekta.ao/uploads/0000/6/2026/10/21/visto-7-praca-do-comercio-lisbon-portugal.jpg'],
  ['Porto', 'OPO', 'porto', 'https://konekta.ao/uploads/0000/6/2026/10/21/visto-14-rabelo-boats-and-ribeira-seen-from-cais.jpg'],
  ['Rio de Janeiro', 'GIG', 'rio_de_janeiro', 'https://konekta.ao/uploads/0000/6/2026/10/21/visto-10-rio-skyline-and-cristo-redentor-from-sug.jpg'],
  ['Cidade do Cabo', 'CPT', 'cidade_do_cabo', 'https://konekta.ao/uploads/0000/6/2026/10/16/destino-cidade-do-cabo.jpg'],
  ['Bruxelas', 'BRU', 'bruxelas', 'https://konekta.ao/uploads/0000/6/2026/10/21/visto-13-grand-place-brussels-panorama-june-2018.jpg'],
  ['Berlim', 'BER', 'berlim', 'https://konekta.ao/uploads/0000/6/2026/10/21/visto-8-brandenburger-tor-morgens.jpg'],
];

export default function FeaturedFlights() {
  const outbound = dayjs().add(30, 'day').format('YYYY-MM-DD');
  const inbound = dayjs().add(37, 'day').format('YYYY-MM-DD');
  return (
    <Stack gap={6}>
      <Box component="section" aria-labelledby="featured-airlines">
        <Typography id="featured-airlines" variant="h3" textAlign="center" mb={3}>Companhias aéreas em destaque</Typography>
        <Grid container spacing={1.5} justifyContent="center">
          {airlines.map(([code, name]) => (
            <Grid key={code} size={{ xs: 6, sm: 3, md: 1.5 }}>
              <Box sx={{ minHeight: 104, p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 2, display: 'grid', placeItems: 'center', textAlign: 'center', bgcolor: 'background.paper' }}>
                <Box component="img" src={`https://assets.duffel.com/img/airlines/for-light-background/full-color-logo/${code}.svg`} alt={name} sx={{ width: 72, height: 42, objectFit: 'contain', mb: .7 }} />
                <Typography variant="caption" fontWeight={700}>{name}</Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Box>

      <Box
        sx={{
          textAlign: { md: 'left', xs: 'center' },
        }}
      >
        <Typography variant="h2" color="text.primary" gutterBottom>
          Voos em destaque
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Seleccionámos estes destinos para si.
        </Typography>
      </Box>
      <Grid container spacing={2}>
        {destinations.map(([city, code, slug, image]) => (
            <Grid key={code} size={{ xs: 12, sm: 6, md: 4 }}>
              <Card sx={{ overflow: 'hidden', height: '100%' }}>
                <CardActionArea component={Link} href={`/flights/luanda-nbj/${slug}-${code.toLowerCase()}/round/economy/1/0/0/${outbound}/${inbound}`} sx={{ height: '100%', alignItems: 'stretch' }}>
                  <Box sx={{ height: 190, backgroundImage: `linear-gradient(180deg, transparent 38%, rgba(1, 9, 28, .86) 100%), url("${image}")`, backgroundSize: 'cover', backgroundPosition: 'center', display: 'flex', flexDirection: 'column', justifyContent: 'end', p: 2.25, color: 'common.white' }}>
                    <Typography variant="caption" fontWeight={700}>A partir de Luanda · NBJ</Typography>
                    <Stack direction="row" justifyContent="space-between" alignItems="end">
                      <Typography variant="h4" color="inherit">{city}</Typography>
                      <Typography variant="subtitle1" color="inherit" fontWeight={800}>{code}</Typography>
                    </Stack>
                    <Typography variant="body2" color="inherit" mt={1}>Pesquisar voos →</Typography>
                  </Box>
                </CardActionArea>
              </Card>
            </Grid>
          ))}
      </Grid>
    </Stack>
  );
}
