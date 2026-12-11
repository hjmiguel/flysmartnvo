'use client'; // Ensures this component runs only on the client side
import React from 'react';

// MUI Components (Material UI)
import { styled } from '@mui/material';
import {
  Card,
  Stack,
  TextField,
  CardContent,
  Box,
  Grid,
  Button,
  Typography,
  Skeleton,
  CardHeader,
  MenuItem,
  Checkbox,
  FormControlLabel,
  FormHelperText,
  Radio,
  RadioGroup,
} from '@mui/material';

// Icons
// import { FaPaypal, FaStripeS } from 'react-icons/fa'; // PayPal icon

// Importing external JSON data (country list)
import { _countries } from '@/_mock/countries';

// Formik (form handling library)

// Custom Phone Input Component
import PhoneInput from 'src/components/phone-input';
import DatePicker from 'src/components/selects/date';
import dayjs from 'dayjs';
import { flightPaymentMethods, FINANCING } from '@/lib/flight-payment-methods';

const LabelStyle = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
}));

export default function CategoryForm({ ...props }) {
  const { formik, isLoading, submitDisabled, sandboxAmount, holdAvailable } = props;
  const [step, setStep] = React.useState(0);
  const [stepError, setStepError] = React.useState('');
  const stepLabels = ['Contacto', 'Viajantes', 'Revisão e pagamento'];

  const advance = async () => {
    const problems = await formik.validateForm();
    const fields = step === 0 ? ['firstName', 'lastName', 'email', 'phone'] : ['travelers'];
    if (fields.some((field) => problems[field])) {
      const checked = step === 0 ? Object.fromEntries(fields.map((field) => [field, true])) : {
        travelers: formik.values.travelers.map(() => ({ name: { firstName: true, lastName: true }, dateOfBirth: true, gender: true })),
      };
      await formik.setTouched({ ...formik.touched, ...checked }, false);
      setStepError('Verifique os campos obrigatórios antes de continuar.');
      return;
    }
    setStepError('');
    setStep(step + 1);
  };

  const categoryLoading = false;

  const { errors, values, touched, setFieldValue, getFieldProps } = formik;
  return (
    <Box position="relative">
      <Stack gap={3}>
        <Typography variant="body2" color="text.secondary" aria-live="polite">Passo {step + 1} de {stepLabels.length} · {stepLabels[step]}</Typography>
        <Card hidden={step !== 0}>
          <CardHeader title="Contacto" />
          <CardContent>
            <Grid container spacing={2}>
              <Grid
                size={{
                  xs: 12,
                  md: 6,
                }}
              >
                {categoryLoading ? (
                  <Skeleton variant="text" width={100} />
                ) : (
                  <LabelStyle
                    component={'label'}
                    variant="overline"
                    htmlFor="first-name"
                  >
                    Primeiro nome
                  </LabelStyle>
                )}
                {categoryLoading ? (
                  <Skeleton variant="rectangular" width="100%" height={56} />
                ) : (
                  <TextField
                    id="first-name"
                    fullWidth
                    {...getFieldProps('firstName')}
                    error={Boolean(touched.firstName && errors.firstName)}
                    helperText={touched.firstName && errors.firstName}
                  />
                )}
              </Grid>
              <Grid
                size={{
                  xs: 12,
                  md: 6,
                }}
              >
                {categoryLoading ? (
                  <Skeleton variant="text" width={100} />
                ) : (
                  <LabelStyle
                    component={'label'}
                    variant="overline"
                    htmlFor="last-name"
                  >
                    Apelido
                  </LabelStyle>
                )}
                {categoryLoading ? (
                  <Skeleton variant="rectangular" width="100%" height={56} />
                ) : (
                  <TextField
                    id="last-name"
                    fullWidth
                    {...getFieldProps('lastName')}
                    error={Boolean(touched.lastName && errors.lastName)}
                    helperText={touched.lastName && errors.lastName}
                  />
                )}
              </Grid>

              <Grid
                size={{
                  xs: 12,
                  md: 6,
                }}
              >
                {categoryLoading ? (
                  <Skeleton variant="text" width={100} />
                ) : (
                  <LabelStyle
                    component={'label'}
                    variant="overline"
                    htmlFor="meta-description"
                  >
                    Email
                  </LabelStyle>
                )}
                {categoryLoading ? (
                  <Skeleton variant="rectangular" width="100%" height={56} />
                ) : (
                  <TextField
                    id="meta-description"
                    fullWidth
                    {...getFieldProps('email')}
                    error={Boolean(touched.email && errors.email)}
                    helperText={touched.email && errors.email}
                  />
                )}
              </Grid>
              <Grid
                size={{
                  xs: 12,
                  md: 6,
                }}
              >
                {categoryLoading ? (
                  <Skeleton variant="text" width={100} />
                ) : (
                  <LabelStyle
                    component={'label'}
                    variant="overline"
                    htmlFor="phone"
                  >
                    Telefone
                  </LabelStyle>
                )}
                {categoryLoading ? (
                  <Skeleton variant="rectangular" width="100%" height={56} />
                ) : (
                  <PhoneInput
                    errors={errors}
                    onChange={(val) => setFieldValue('phone', val)}
                    value={values.phone}
                  />
                )}
              </Grid>
            </Grid>
          </CardContent>
        </Card>
        <Card hidden={step !== 1}>
          <CardHeader title="Viajantes" />
          <CardContent>
            <Box>
              {values.travelers.map((traveler, index) => (
                <Box key={index} mb={3}>
                  <Typography
                    variant="subtitle1"
                    color="text.primary"
                    fontWeight={600}
                    sx={{ pb: 2 }}
                  >
                    {{ adult: 'Adulto', children: 'Criança', infant: 'Bebé' }[traveler.type] || 'Viajante'} {traveler.count}
                  </Typography>
                  <Grid container spacing={2}>
                    <Grid
                      item
                      size={{
                        xs: 12,
                        sm: 6,
                      }}
                    >
                      <LabelStyle
                        component={'label'}
                        variant="overline"
                        htmlFor="first-name"
                      >
                        Primeiro nome
                      </LabelStyle>
                      <TextField
                        if="first-name"
                        fullWidth
                        {...getFieldProps(`travelers[${index}].name.firstName`)}
                        error={Boolean(
                          touched.travelers?.[index]?.name?.firstName &&
                          errors.travelers?.[index]?.name?.firstName
                        )}
                        helperText={
                          touched.travelers?.[index]?.name?.firstName &&
                          errors.travelers?.[index]?.name?.firstName
                        }
                      />
                    </Grid>
                    <Grid
                      size={{
                        xs: 12,
                        sm: 6,
                      }}
                    >
                      <LabelStyle
                        component={'label'}
                        variant="overline"
                        htmlFor="last-name"
                      >
                        Apelido
                      </LabelStyle>
                      <TextField
                        id={'last-name'}
                        fullWidth
                        {...getFieldProps(`travelers[${index}].name.lastName`)}
                        error={Boolean(
                          touched.travelers?.[index]?.name?.lastName &&
                          errors.travelers?.[index]?.name?.lastName
                        )}
                        helperText={
                          touched.travelers?.[index]?.name?.lastName &&
                          errors.travelers?.[index]?.name?.lastName
                        }
                      />
                    </Grid>
                    <Grid
                      size={{
                        xs: 12,
                        sm: 6,
                      }}
                    >
                      <LabelStyle
                        component={'label'}
                        variant="overline"
                        htmlFor={`dob-${index}`}
                      >
                        Data de nascimento
                      </LabelStyle>

                      <TextField
                        id={`dob-${index}`}
                        type="date"
                        fullWidth
                        {...getFieldProps(`travelers[${index}].dateOfBirth`)}
                        error={Boolean(touched.travelers?.[index]?.dateOfBirth && errors.travelers?.[index]?.dateOfBirth)}
                        helperText={touched.travelers?.[index]?.dateOfBirth && errors.travelers?.[index]?.dateOfBirth}
                      />
                    </Grid>
                    <Grid
                      size={{
                        xs: 12,
                        sm: 6,
                      }}
                    >
                      <LabelStyle
                        component={'label'}
                        variant="overline"
                        htmlFor="gender"
                      >
                        Género
                      </LabelStyle>
                      <TextField
                        id="gender"
                        select
                        fullWidth
                        {...getFieldProps(`travelers[${index}].gender`)}
                        error={Boolean(
                          touched.travelers?.[index]?.gender &&
                          errors.travelers?.[index]?.gender
                        )}
                        helperText={
                          touched.travelers?.[index]?.gender &&
                          errors.travelers?.[index]?.gender
                        }
                      >
                        <MenuItem value="MALE">Masculino</MenuItem>
                        <MenuItem value="FEMAIL">Feminino</MenuItem>
                      </TextField>
                    </Grid>
                    {traveler.documents.map((document, docIndex) => (
                      <React.Fragment key={100 + docIndex}>
                        <Grid
                          size={{
                            xs: 12,
                            sm: 6,
                          }}
                        >
                          <LabelStyle
                            component={'label'}
                            variant="overline"
                            htmlFor="doc-type"
                          >
                            Document Type
                          </LabelStyle>
                          <TextField
                            id="doc-type"
                            fullWidth
                            {...getFieldProps(
                              `travelers[${index}].documents[${docIndex}].documentType`
                            )}
                            error={Boolean(
                              touched.travelers?.[index]?.documents?.[docIndex]
                                ?.documentType &&
                              errors.travelers?.[index]?.documents?.[docIndex]
                                ?.documentType
                            )}
                            inputProps={{
                              readOnly: true,
                            }}
                            helperText={
                              touched.travelers?.[index]?.documents?.[docIndex]
                                ?.documentType &&
                              errors.travelers?.[index]?.documents?.[docIndex]
                                ?.documentType
                            }
                          />
                        </Grid>
                        <Grid
                          size={{
                            xs: 12,
                            sm: 6,
                          }}
                        >
                          <LabelStyle
                            component={'label'}
                            variant="overline"
                            htmlFor="nationality"
                          >
                            Nationality
                          </LabelStyle>

                          <TextField
                            id="nationality"
                            select
                            fullWidth
                            placeholder="Country"
                            {...getFieldProps(
                              `travelers[${index}].documents[${docIndex}].nationality`
                            )}
                            SelectProps={{ native: true }}
                            error={Boolean(
                              touched.travelers?.[index]?.documents?.[docIndex]
                                ?.nationality &&
                              errors.travelers?.[index]?.documents?.[docIndex]
                                ?.nationality
                            )}
                            helperText={
                              touched.travelers?.[index]?.documents?.[docIndex]
                                ?.nationality &&
                              errors.travelers?.[index]?.documents?.[docIndex]
                                ?.nationality
                            }
                          >
                            {_countries.map((option) => (
                              <option
                                key={option.alpha3 + 'nationality'}
                                value={option.alpha3}
                              >
                                {option.name}
                              </option>
                            ))}
                          </TextField>
                        </Grid>
                        <Grid
                          size={{
                            xs: 12,
                            sm: 6,
                          }}
                        >
                          <LabelStyle
                            component={'label'}
                            variant="overline"
                            htmlFor="issuance-country"
                          >
                            Issuance Country
                          </LabelStyle>

                          <TextField
                            id="issuance-country"
                            select
                            fullWidth
                            placeholder="Country"
                            {...getFieldProps(
                              `travelers[${index}].documents[${docIndex}].issuanceCountry`
                            )}
                            SelectProps={{ native: true }}
                            error={Boolean(
                              touched.travelers?.[index]?.documents?.[docIndex]
                                ?.issuanceCountry &&
                              errors.travelers?.[index]?.documents?.[docIndex]
                                ?.issuanceCountry
                            )}
                            helperText={
                              touched.travelers?.[index]?.documents?.[docIndex]
                                ?.issuanceCountry &&
                              errors.travelers?.[index]?.documents?.[docIndex]
                                ?.issuanceCountry
                            }
                          >
                            {_countries.map((option) => (
                              <option
                                key={option.alpha3 + 'country'}
                                value={option.alpha3}
                              >
                                {option.name}
                              </option>
                            ))}
                          </TextField>
                        </Grid>
                        <Grid
                          size={{
                            xs: 12,
                            sm: 6,
                          }}
                        >
                          <LabelStyle
                            component={'label'}
                            variant="overline"
                            htmlFor="p-n"
                          >
                            Passport Number
                          </LabelStyle>
                          <TextField
                            id="p-n"
                            fullWidth
                            {...getFieldProps(
                              `travelers[${index}].documents[${docIndex}].number`
                            )}
                            error={Boolean(
                              touched.travelers?.[index]?.documents?.[docIndex]
                                ?.number &&
                              errors.travelers?.[index]?.documents?.[docIndex]
                                ?.number
                            )}
                            helperText={
                              touched.travelers?.[index]?.documents?.[docIndex]
                                ?.number &&
                              errors.travelers?.[index]?.documents?.[docIndex]
                                ?.number
                            }
                          />
                        </Grid>
                        <Grid
                          size={{
                            xs: 12,
                            sm: 6,
                          }}
                        >
                          <LabelStyle
                            component={'label'}
                            variant="overline"
                            htmlFor="expiry"
                          >
                            Expiry Date
                          </LabelStyle>
                          <DatePicker
                            setStartDate={(val) => {
                              setFieldValue(
                                `travelers[${index}].documents[${docIndex}].expiryDate`,
                                val.toDate()
                              );
                            }}
                            startDate={dayjs(
                              values.travelers[index].expiryDate
                            )}
                          />
                        </Grid>
                      </React.Fragment>
                    ))}
                  </Grid>
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
        <Card hidden={step !== 2}>
          <CardHeader title="Revisão e pagamento" />
          <CardContent>
            <Stack spacing={1} mb={2}>
              <Typography>{values.firstName} {values.lastName} · {values.email} · {values.phone}</Typography>
              <Button type="button" onClick={() => setStep(0)} sx={{ alignSelf: 'start' }}>Editar contacto</Button>
              {values.travelers.map((traveller) => <Typography key={traveller.id}>{traveller.name.firstName} {traveller.name.lastName}</Typography>)}
              <Button type="button" onClick={() => setStep(1)} sx={{ alignSelf: 'start' }}>Editar viajantes</Button>
            </Stack>
            <Typography mb={2}>{holdAvailable
              ? 'Prazo de pré-reserva até 2 horas, sujeito à confirmação da companhia. A validade do preço será indicada no pedido.'
              : 'Esta oferta não permite pré-reserva. Volte aos resultados para escolher outro voo.'}</Typography>
            <RadioGroup
              aria-label="Método de pagamento"
              name="paymentMethod"
              value={values.paymentMethod}
              onChange={(event) => setFieldValue('paymentMethod', event.target.value)}
            >
              {flightPaymentMethods.map(({ key, label, description }) => (
                <FormControlLabel
                  key={key}
                  value={key}
                  control={<Radio disabled={key !== FINANCING && !sandboxAmount} />}
                  label={<Box sx={{ my: 1 }}>
                    <Typography fontWeight={600}>{label}</Typography>
                    <Typography variant="body2" color="text.secondary">{description}{key !== FINANCING && sandboxAmount ? ' · ' + Number(sandboxAmount).toLocaleString('pt-PT', { style: 'currency', currency: 'AOA' }) : ''}</Typography>
                  </Box>}
                />
              ))}
            </RadioGroup>
            <FormControlLabel
              control={<Checkbox checked={values.acceptTerms} onChange={(event) => setFieldValue('acceptTerms', event.target.checked)} />}
              label={<span>Li e aceito os <a href="/terms-conditions" target="_blank" rel="noreferrer">termos e condições</a>.</span>}
            />
            {touched.acceptTerms && errors.acceptTerms ? <FormHelperText error>{errors.acceptTerms}</FormHelperText> : null}
            <Typography variant="body2" color="text.secondary" mt={1}>{values.paymentMethod === FINANCING
              ? 'Ao continuar, envia um pedido para análise de financiamento.'
              : 'Ao continuar, recebe os dados para pagar por referência.'}</Typography>
          </CardContent>
        </Card>
        {stepError ? <FormHelperText error role="alert">{stepError}</FormHelperText> : null}
        <Stack direction="row" gap={1}>
        {step > 0 ? <Button type="button" onClick={() => { setStepError(''); setStep(step - 1); }}>Anterior</Button> : null}
        {step < 2 ? <Button type="button" variant="contained" onClick={advance}>Continuar</Button> : (
        <Button
          type="submit"
          size="large"
          variant="contained"
          loading={isLoading}
          disabled={submitDisabled || holdAvailable !== true}
        >
          Processar pagamento
        </Button>)}
        </Stack>
      </Stack>
    </Box>
  );
}
