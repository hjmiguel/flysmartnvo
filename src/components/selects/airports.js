import * as React from 'react';
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';
import Stack from '@mui/material/Stack';
import InputAdornment from '@mui/material/InputAdornment';
import Fab from '@mui/material/Fab';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { FaAngleDown } from 'react-icons/fa6';
import { RiFlightTakeoffFill, RiFlightLandLine } from 'react-icons/ri';
import { TbArrowsExchange } from 'react-icons/tb';
// import * as api from "src/services";

export function CitySelect({
  label,
  isDeparture,
  setDepartureAirport,
  departureAirport,
  setArrivalAirport,
  arrivalAirport,
}) {
  const [options, setOptions] = React.useState([]);
  const [inputValue, setInputValue] = React.useState('');
  const [loading, setLoading] = React.useState(false);

  React.useEffect(() => {
    const controller = new AbortController();
    const query = inputValue.trim();
    if (query.length < 2) {
      setOptions([]);
      setLoading(false);
      return;
    }
    const timeout = window.setTimeout(async () => {
      setLoading(true);
      try {
        const response = await fetch(`/api/flights/airports?query=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        const result = await response.json();
        setOptions(response.ok ? result.data || [] : []);
      } catch (error) {
        if (error.name !== 'AbortError') setOptions([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [inputValue]);

  return (
    <Autocomplete
      id="country-select-demo"
      sx={{
        width: { xs: '100%' },
        input: { fontWeight: 500 },
      }}
      options={options}
      autoHighlight
      loading={loading}
      onChange={(_, value) =>
        isDeparture ? setDepartureAirport?.(value) : setArrivalAirport?.(value)
      }
      value={isDeparture ? departureAirport : arrivalAirport || null}
      getOptionLabel={(option) => `${option.city} - ${option.code}`}
      loadingText="A procurar aeroportos…"
      noOptionsText={inputValue.length < 2 ? 'Escreva pelo menos 2 caracteres' : 'Nenhum aeroporto encontrado'}
      popupIcon={<FaAngleDown fontSize={16} />}
      renderOption={(props, option) => (
        <Box
          {...props}
          key={option.code}
          component="li"
          sx={{ '& > img': { mr: 2, flexShrink: 0 } }}
        >
          <Stack>
            <Typography
              variant="body1"
              color="text.primary"
              sx={{
                textTransform: 'capitalize!important',
                fontSize: '14px!important',
                fontWeight: 600,
              }}
              noWrap
            >
              {option.city} - {option.code}
            </Typography>
            <Typography
              variant="body1"
              color="text.secondary"
              sx={{
                textTransform: 'capitalize!important',
                fontSize: '12px!important',
              }}
              noWrap
            >
              {option.airport} {option.country ? `• ${option.country}` : ''}
            </Typography>
          </Stack>
        </Box>
      )}
      renderInput={(params) => (
        <TextField
          {...params}
          placeholder={label}
          onChange={(e) => setInputValue(e.target.value)}
          InputProps={{
            ...params.InputProps,
            autoComplete: 'new-password',
            startAdornment: (
              <InputAdornment position="start">
                {isDeparture ? (
                  <RiFlightTakeoffFill fontSize={20} />
                ) : (
                  <RiFlightLandLine fontSize={20} />
                )}
              </InputAdornment>
            ),
          }}
        />
      )}
    />
  );
}
export default function Asynchronous({
  setDepartureAirport,
  setArrivalAirport,
  departureAirport,
  arrivalAirport,
  data,
}) {
  const onExchangeRoute = () => {
    setDepartureAirport(arrivalAirport);
    setArrivalAirport(departureAirport);
  };

  return (
    <Stack
      gap={2}
      sx={{
        position: 'relative',
        flexDirection: { sm: 'row', xs: 'column' },
      }}
    >
      <CitySelect
        data={data}
        label="Cidade ou aeroporto"
        isDeparture
        departureAirport={departureAirport}
        setDepartureAirport={setDepartureAirport}
      />
      <CitySelect
        data={data}
        label="Cidade ou aeroporto"
        setArrivalAirport={setArrivalAirport}
        arrivalAirport={arrivalAirport}
      />
      <Fab
        color="default"
        aria-label="change-airports"
        size="small"
        onClick={onExchangeRoute}
        sx={{
          boxShadow: 'none',
          border: (theme) => '1px solid ' + theme.palette.primary.main,
          bgcolor: (theme) => alpha(theme.palette.primary.main, 0.1),
          backdropFilter: 'blur(4px)',
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: 32,
          height: 32,
          minHeight: 32,
          transform: 'translate(-50%, -50%)',
          svg: { fontSize: 20, color: 'primary.main' },
        }}
      >
        <TbArrowsExchange />
      </Fab>
    </Stack>
  );
}
