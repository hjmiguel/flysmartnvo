'use client';

import React from 'react';
import { Box, Stack, Fab, useMediaQuery } from '@mui/material';
import { BsAirplaneEngines } from 'react-icons/bs';
import HeroCard from 'src/components/cards/hero-card';

const modules = [
  {
    name: 'flights',
    icon: <BsAirplaneEngines />,
  },
];

export default function HeroSearch({ data }) {
  const isSmallScreen = useMediaQuery('(max-width:768px)');

  return (
    <Box sx={{ pt: 2.4, position: 'relative' }}>
      <Stack
        direction="row"
        gap={1}
        sx={{
          bgcolor: 'rgba(255,255,255,.98)',
          position: 'absolute',
          top: 0,
          left: '24px',
          p: 0.5,
          zIndex: 11,
          borderRadius: '27px',
          border: (theme) => '1px solid ' + theme.palette.divider,
        }}
      >
        {modules.map((module) => (
          <Fab
            variant={isSmallScreen ? 'circular' : 'extended'}
            color="inherit"
            disableTouchRipple
            sx={{
              textTransform: 'uppercase',
              fontSize: 14,
              fontWeight: 600,
              svg: { mr: isSmallScreen ? 0 : 1 },
              bgcolor: 'transparent',
              boxShadow: 'none',
            }}
            size="small"
            key={module.name}
          >
            {module.icon} {isSmallScreen ? null : module.name}
          </Fab>
        ))}
      </Stack>
      <HeroCard data={data} />
    </Box>
  );
}
