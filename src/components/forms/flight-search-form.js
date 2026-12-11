'use client';

import React from 'react';
import {
  Radio,
  RadioGroup,
  FormControlLabel,
  FormControl,
  Checkbox,
  Box,
  Stack,
  Fab,
  Button,
  Grid,
} from '@mui/material';
import AirportsSelect from 'src/components/selects/airports';
import DateRange from '../selects/date-range';
import TravelersSelect from '../selects/flight-travelers';
import DatePicker from 'src/components/selects/date';
import { FiSearch } from 'react-icons/fi';
import dayjs from 'dayjs';
import { useRouter } from '@bprogress/next';
import { capitalize } from 'lodash';
import { useSelector, currency } from '@/redux';
import shape from '@/theme/shape';

function formatDate(date) {
  const year = new Date(date).getFullYear();
  const month = String(new Date(date).getMonth() + 1).padStart(2, '0');
  const day = String(new Date(date).getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function FlightSearchForm({ slug }) {
  const isHome = !slug;
  const currentCurrency = useSelector(currency);

  let payload = null;

  if (Array.isArray(slug) && slug.length >= 8) {
    payload = {
      origin: slug[0]?.split('-') || ['London', 'LHR'],
      destination: slug[1]?.split('-') || ['Dubai', 'DXB'],
      trip: slug[2] || 'oneway',
      type: slug[3] || 'economy',
      adults: Number(slug[4]),
      childrens: Number(slug[5]),
      infants: Number(slug[6]),
      departure_date: slug[7],
      currency: currentCurrency || 'USD',
    };

    if (payload.trip === 'round' && slug[8]) {
      payload.return_date = slug[8];
    }
  } else {
    payload = {
      origin: ['Luanda', 'LAD'],
      destination: ['Lisbon', 'LIS'],
      trip: 'oneway',
      type: 'economy',
      adults: 1,
      infants: 0,
      childrens: 0,
      departure_date: dayjs().add(2, 'day').format('YYYY-MM-DD'),
      currency: currentCurrency || 'USD',
      return_date: dayjs().add(5, 'day').format('YYYY-MM-DD'),
    };
  }

  const router = useRouter();
  const [cabinClass, setCabinClass] = React.useState(payload.type);
  const [tripType, setTripType] = React.useState(payload.trip);

  const [departureAirport, setDepartureAirport] = React.useState({
    city: capitalize(payload.origin[0].split('_').join(' ')),
    code: payload.origin[1]?.toUpperCase(),
  });

  const [arrivalAirport, setArrivalAirport] = React.useState({
    city: capitalize(payload.destination[0].split('_').join(' ')),
    code: payload.destination[1]?.toUpperCase(),
  });

  const [travelers, setTravelers] = React.useState({
    infants: payload.infants,
    childrens: payload.childrens,
    adults: payload.adults,
  });

  const [departureDate, setDepartureDate] = React.useState(
    payload?.departure_date
      ? dayjs(payload.departure_date)
      : dayjs().add(2, 'day')
  );

  const [returnDate, setReturnDate] = React.useState(
    payload?.trip === 'round' && payload?.return_date
      ? dayjs(payload.return_date)
      : dayjs().add(5, 'day')
  );

  const isRoundTrip = tripType === 'round';

  const handleSearch = () => {
    router.push(
      `/flights/${departureAirport?.city
        .toLocaleLowerCase()
        .split(' ')
        .join(
          '_'
        )}-${departureAirport?.code.toLocaleLowerCase()}/${arrivalAirport?.city
        .toLocaleLowerCase()
        .split(' ')
        .join(
          '_'
        )}-${arrivalAirport.code.toLocaleLowerCase()}/${tripType}/${cabinClass}/${
        travelers.adults
      }/${travelers.childrens}/${travelers.infants}/${formatDate(
        departureDate
      )}${tripType === 'round' ? '/' + formatDate(returnDate) : ''}`
    );
  };

  return (
    <div>
      <Stack gap={1} alignItems="center" justifyContent="space-between" sx={{ mb: 2, flexDirection: { sm: 'row', xs: 'column' } }}>
        <FormControl>
          <RadioGroup
            row
            aria-labelledby="trip-type-radio-group"
            name="trip-type-radio-group"
            onChange={(e) => setTripType(e.target.value)}
            value={tripType}
          >
            <FormControlLabel
              value="oneway"
              control={<Radio sx={{ display: 'none' }} />}
              label="Só ida"
              sx={{ m: 0, '& .MuiFormControlLabel-label': { px: 2, py: 1, borderRadius: 2, fontWeight: 700, color: tripType === 'oneway' ? 'common.white' : 'text.secondary', bgcolor: tripType === 'oneway' ? 'primary.main' : 'transparent' } }}
            />
            <FormControlLabel
              value="round"
              control={<Radio sx={{ display: 'none' }} />}
              label="Ida e volta"
              sx={{ m: 0, '& .MuiFormControlLabel-label': { px: 2, py: 1, borderRadius: 2, fontWeight: 700, color: tripType === 'round' ? 'common.white' : 'text.secondary', bgcolor: tripType === 'round' ? 'primary.main' : 'transparent' } }}
            />
          </RadioGroup>
        </FormControl>
      </Stack>
      <Box sx={{ width: '100%' }}>
        <Grid container spacing={2}>
          <Grid
            size={
              isHome
                ? { xs: 12, md: 4.5 }
                : {
                    xs: 12,
                    md: isRoundTrip ? 5.6 : 6,
                  }
            }
          >
            <AirportsSelect
              data={[]}
              setDepartureAirport={setDepartureAirport}
              setArrivalAirport={setArrivalAirport}
              departureAirport={departureAirport}
              arrivalAirport={arrivalAirport}
            />
          </Grid>
          <Grid
            size={
              isHome
                ? {
                    xs: 12,
                    sm: 6,
                    md: 2.5,
                  }
                : { xs: 12, md: isRoundTrip ? 3 : 2 }
            }
          >
            {isRoundTrip ? (
              <DateRange
                setStartDate={setDepartureDate}
                startDate={departureDate}
                setEndDate={setReturnDate}
                endDate={returnDate}
              />
            ) : (
              <DatePicker
                startDate={departureDate}
                setStartDate={setDepartureDate}
              />
            )}
          </Grid>

          <Grid
            size={
              isHome
                ? {
                    xs: 12,
                    sm: 6,
                    md: 3,
                  }
                : { xs: 12, sm: 10, md: isRoundTrip ? 2.6 : 3.2 }
            }
          >
            <TravelersSelect
              travelers={{
                infants: payload.infants,
                childrens: payload.childrens,
                adults: payload.adults,
              }}
              setTravelers={(v) => setTravelers(v)}
              cabinClass={cabinClass}
              setCabinClass={setCabinClass}
            />
          </Grid>
          <Grid
            size={
              isHome
                ? { xs: 12, md: 2 }
                : {
                    xs: 12,
                    sm: 2,
                    md: 0.8,
                  }
            }
          >
            {isHome ? (
              <Button
                variant="contained"
                disabled={!departureAirport || !arrivalAirport}
                color="primary"
                size="large"
                fullWidth
                sx={{
                  borderRadius: '8px',
                  fontSize: 18,
                  p: '12px',
                  minHeight: 56,
                  width: '100%',
                }}
                onClick={handleSearch}
                startIcon={<FiSearch />}
              >
                Pesquisar voos
              </Button>
            ) : (
              <Fab
                disabled={!departureAirport || !arrivalAirport}
                component={Button}
                color="primary"
                onClick={handleSearch}
                size="large"
                sx={{
                  borderRadius: shape.borderRadius + 'px',
                  width: '100%',
                  '& .search': {
                    fontSize: 28,
                  },
                }}
              >
                <FiSearch className="search" />
              </Fab>
            )}
          </Grid>
        </Grid>
      </Box>
      {isHome ? (
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={0.5} mt={2} alignItems={{ sm: 'center' }}>
          <FormControlLabel control={<Checkbox size="small" />} label="Voos directos" sx={{ '& .MuiFormControlLabel-label': { fontSize: 14, fontWeight: 600 } }} />
          <FormControlLabel control={<Checkbox size="small" />} label="Bagagem de porão incluída" sx={{ '& .MuiFormControlLabel-label': { fontSize: 14, fontWeight: 600 } }} />
        </Stack>
      ) : null}
    </div>
  );
}
