'use client';
import React from 'react';
import { useRouter } from 'next/navigation';

// MUI Components
import { Grid, Alert, CircularProgress, Stack } from '@mui/material';

// React Query (Data fetching & mutations)
// import { useQuery, useMutation } from "react-query";

// Formik for form handling
import { FormikProvider, useFormik, Form } from 'formik';
import * as Yup from 'yup';

// Phone validation
import { isValidPhoneNumber } from 'react-phone-number-input';

// API Calls
// import * as api from "src/services";

// Notifications
// import toast from 'react-hot-toast';

// Navigation

// Custom Components
import BookingForm from 'src/components/forms/booking';
import FlightDetails from '@/components/cards/flight-details';
import { bookingStatusLabels, FINANCING, flightPaymentMethods } from '@/lib/flight-payment-methods';

// Redux State Management
import { useSelector, useDispatch, booking, flightSlice } from '@/redux';
// import ExpiryCountDown from "@/components/expiryCountdown";

const Booking = () => {
  const bookingState = useSelector(booking);
  const bookingData = bookingState?.bookingDetails || bookingState;
  const [currentBooking, setCurrentBooking] = React.useState(bookingData);
  const [revalidation, setRevalidation] = React.useState({ loading: Boolean(bookingData?.offerId), error: '' });

  const dispatch = useDispatch();
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [checkout, setCheckout] = React.useState(null);
  const pendingRequest = React.useRef(null);
  const [submitError, setSubmitError] = React.useState('');
  const [account, setAccount] = React.useState(null);

  React.useEffect(() => {
    setCurrentBooking(bookingData);
    if (!bookingData?.offerId) {
      setRevalidation({ loading: false, error: '' });
      return undefined;
    }
    const controller = new AbortController();
    const refreshOffer = async () => {
      setRevalidation({ loading: true, error: '' });
      try {
        const response = await fetch(`/api/flights/offers/${bookingData.offerId}`, { signal: controller.signal });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'A oferta deixou de estar disponível.');
        if (!controller.signal.aborted) {
          setCurrentBooking((current) => ({ ...current, ...result.offer }));
          setRevalidation({ loading: false, error: '' });
        }
      } catch (error) {
        if (!controller.signal.aborted) setRevalidation({ loading: false, error: error.message || 'Não foi possível revalidar a oferta.' });
      }
    };
    refreshOffer();
    return () => controller.abort();
  }, [bookingData?.offerId]);
  const { setFieldValue, ...formikRest } = useFormik({
    initialValues: {
      travelers:
        bookingData?.travelers?.map((trav) => ({
          id: trav.id,
          type: trav.type,
          count: trav.count,
          dateOfBirth: '',
          name: { firstName: '', lastName: '' },
          gender: '',
          documents: [
            {
              documentType: 'Passport',
              number: '',
              expiryDate: '',
              issuanceCountry: '',
              nationality: '',
              holder: true,
            },
          ],
        })) || [],
      phone: '',
      email: '',
      firstName: '',
      lastName: '',
      paymentMethod: FINANCING,
      acceptTerms: false,
    },
    enableReinitialize: true,
    validationSchema: Yup.object().shape({
      firstName: Yup.string().required('Indique o primeiro nome.'),
      lastName: Yup.string().required('Indique o apelido.'),
      paymentMethod: Yup.string().oneOf(flightPaymentMethods.map(({ key }) => key)).required('Seleccione um método de pagamento.'),
      acceptTerms: Yup.boolean().oneOf([true], 'Aceite os termos e condições.'),
      email: Yup.string()
        .email('Introduza um e-mail válido.')
        .required('Indique o e-mail.'),
      phone: Yup.string()
        .required('Indique o telefone.')
        .test('is-valid-phone', 'Introduza um telefone válido.', (value) =>
          isValidPhoneNumber(value || '')
        ),
      travelers: Yup.array().of(
        Yup.object().shape({
          id: Yup.string().required('ID is required'),
          name: Yup.object().shape({
            firstName: Yup.string().required('Indique o primeiro nome.'),
            lastName: Yup.string().required('Indique o apelido.'),
          }),
          dateOfBirth: Yup.string().required('Indique a data de nascimento.'),
          gender: Yup.string().required('Seleccione o género.'),
          // documents: Yup.array().of(
          //   Yup.object().shape({
          //     documentType: Yup.string().required('Document Type is required'),
          //     number: Yup.string().required('Number is required'),
          //     expiryDate: Yup.string().required('Expiry Date is required'),
          //     issuanceCountry: Yup.string().required(
          //       'Issuance Country is required'
          //     ),
          //     nationality: Yup.string().required('Nationality is required'),
          //   })
          // ),
        })
      ),
    }),
    onSubmit: async (values) => {
      if (checkout || currentBooking?.holdAvailable !== true || revalidation.loading || revalidation.error || !currentBooking?.offerId) return;
      try {
        setLoading(true);
        setSubmitError('');
        const requestKey = `${currentBooking.offerId}:${values.paymentMethod}`;
        if (pendingRequest.current?.key !== requestKey) pendingRequest.current = { key: requestKey, id: crypto.randomUUID() };
        const response = await fetch('/api/bookings/drafts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            offerId: currentBooking.offerId,
            amount: currentBooking.price,
            currency: currentBooking.currency,
            sandboxAmount: currentBooking.sandboxAmount,
            paymentMethod: values.paymentMethod,
            requestId: pendingRequest.current.id,
            acceptTerms: values.acceptTerms,
            contact: {
              firstName: values.firstName,
              lastName: values.lastName,
              email: values.email,
              phone: values.phone,
            },
            passengers: values.travelers.map((traveller, index) => ({
              ...traveller,
              id: currentBooking.passengerIds?.[index] || traveller.id,
            })),
          }),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Não foi possível criar o pedido de reserva.');
        setCheckout(result);
        dispatch(flightSlice.actions.confirmBooking({
          bookingDetails: currentBooking,
          contactDetails: {
            firstName: values.firstName,
            lastName: values.lastName,
            email: values.email,
            phone: values.phone,
          },
          paymentMethod: values.paymentMethod,
          travelers: values.travelers,
          draftId: result.id,
          bookingStatus: result.status,
        }));
        router.push(`/invoice/${result.id}`);
      } catch (error) {
        setSubmitError(error.message || 'Não foi possível criar o pedido de reserva.');
      } finally {
        setLoading(false);
      }
    },
  });

  const { handleSubmit } = formikRest;

  React.useEffect(() => {
    let active = true;
    fetch('/api/auth/session')
      .then(async (response) => (response.ok ? response.json() : null))
      .then((result) => {
        if (active && result?.user) setAccount(result.user);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  React.useEffect(() => {
    if (!account) return;
    const values = formikRest.values;
    if (!values.firstName) setFieldValue('firstName', account.firstName);
    if (!values.lastName) setFieldValue('lastName', account.lastName);
    if (!values.email) setFieldValue('email', account.email);
    if (!values.phone && account.phone) setFieldValue('phone', account.phone);
    if (values.travelers?.[0]) {
      if (!values.travelers[0].name?.firstName) setFieldValue('travelers[0].name.firstName', account.firstName);
      if (!values.travelers[0].name?.lastName) setFieldValue('travelers[0].name.lastName', account.lastName);
      if (!values.travelers[0].gender && account.gender) setFieldValue('travelers[0].gender', account.gender);
    }
  }, [account, formikRest.values, setFieldValue]);

  // const { data: paymentGateways, isLoading: paymentLoading } = useQuery(
  //   ["get-payment-gateways"],
  //   () => api.paymentMethods(),
  //   {
  //     onSuccess: (res) =>
  //       setFieldValue("paymentMethod", res?.data[0]?.name || ""),
  //   }
  // );

  // const { mutate, isLoading } = useMutation("order", api.createFlightBooking, {
  //   onSuccess: (data) => {
  //     toast.success("Invoice generated.");
  //     dispatch(flightSlice.actions.confirmBooking(data));
  //     router.push("/en/invoice/" + data.bookingId);
  //   },
  //   onError: (err) => {
  //     toast.error(err?.response?.data?.message || "Something went wrong");
  //   },
  // });

  return (
    <FormikProvider value={{ ...formikRest, setFieldValue }}>
      <Form noValidate autoComplete="off" onSubmit={handleSubmit}>
        {/* <ExpiryCountDown /> */}
        <Grid
          container
          spacing={3}
          sx={{
            flexDirection: {
              md: 'row',
              xs: 'column-reverse',
            },
          }}
        >
          {revalidation.loading ? <Grid size={12}><Stack direction="row" spacing={1} alignItems="center"><CircularProgress size={18} /> A revalidar preço e disponibilidade da oferta…</Stack></Grid> : null}
          {revalidation.error ? <Grid size={12}><Alert severity="warning">{revalidation.error} Volte aos resultados para escolher outra oferta.</Alert></Grid> : null}
          {account ? <Grid size={12}><Alert severity="info">Os dados de contacto da sua conta foram preenchidos. Complete apenas os dados em falta para cada viajante.</Alert></Grid> : null}
          {submitError ? <Grid size={12}><Alert severity="error">{submitError}</Alert></Grid> : null}
          {checkout ? <Grid size={12}><Alert severity="success">
            {bookingStatusLabels[checkout.status] ?? checkout.status}. Consulte o <a href={`/invoice/${checkout.id}`}>pedido de reserva</a>.
            {checkout.status === 'awaiting_sandbox_payment' && checkout.payment ? <p>
              Referência de teste {checkout.payment.reference} · Entidade {checkout.payment.entity} · {Number(checkout.payment.amount).toLocaleString('pt-PT', { style: 'currency', currency: 'AOA' })} · Válida até {new Date(checkout.payment.expiresAt).toLocaleString('pt-PT', { timeZone: 'Africa/Luanda' })} (Luanda).
            </p> : null}
          </Alert></Grid> : null}
          <Grid size={{ xs: 12, md: 8 }}>
            <BookingForm
              isLoading={loading}
              submitDisabled={revalidation.loading || Boolean(revalidation.error) || !currentBooking?.offerId || Boolean(checkout)}
              sandboxAmount={currentBooking?.sandboxAmount}
              holdAvailable={currentBooking?.holdAvailable}
              formik={{ ...formikRest, setFieldValue }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <FlightDetails data={currentBooking} />
          </Grid>
        </Grid>
      </Form>
    </FormikProvider>
  );
};

export default Booking;
