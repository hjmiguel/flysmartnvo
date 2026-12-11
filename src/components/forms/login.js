'use client';
import { safeRedirect } from 'src/utils/security';
import * as Yup from 'yup';
import { useState } from 'react';
import RouterLink from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useRouter } from '@bprogress/next';
import { useFormik, Form, FormikProvider } from 'formik';
import {
  Link,
  Typography,
  Stack,
  Checkbox,
  TextField,
  IconButton,
  InputAdornment,
  FormControlLabel,
  Button,
} from '@mui/material';
import {
  MdOutlineVisibility,
  MdLock,
  MdOutlineVisibilityOff,
} from 'react-icons/md';
import { IoMdMail } from 'react-icons/io';
import { toast } from 'react-hot-toast';
import { useDispatch } from 'react-redux';
import { setLogin } from '@/lib/redux/slices/user';

export default function LoginForm() {
  const router = useRouter();
  const dispatch = useDispatch();
  const searchParam = useSearchParams();
  const redirect = searchParam.get('redirect');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async (values) => {
    setLoading(true);
    try {
      const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Não foi possível iniciar sessão.');
      dispatch(setLogin(result.user));
      toast.success('Sessão iniciada com sucesso.');
      router.push(safeRedirect(redirect));
    } catch (error) {
      toast.error(error.message || 'Não foi possível iniciar sessão.');
    } finally { setLoading(false); }
  };

  const LoginSchema = Yup.object().shape({
    email: Yup.string()
      .email('Enter valid email')
      .required('Email is required.'),
    password: Yup.string()
      .required('Password is required.')
      .min(8, 'Password should be 8 characters or longer.'),
  });

  const formik = useFormik({
    initialValues: {
      email: '',
      password: '',
      remember: true,
    },
    validationSchema: LoginSchema,
    onSubmit: handleLogin,
  });

  const {
    errors,
    touched,
    values,
    handleSubmit,
    getFieldProps,
  } = formik;

  return (
    <>

      <FormikProvider value={formik}>
        <Form autoComplete="off" noValidate onSubmit={handleSubmit}>
          <Stack spacing={3}>
            <Stack gap={0.5} width={1}>
              <Typography
                variant="overline"
                color="text.primary"
                htmlFor="email"
                component="label"
              >
                Email
              </Typography>
              <TextField
                id="email"
                fullWidth
                autoComplete="username"
                type="email"
                {...getFieldProps('email')}
                error={Boolean(touched.email && errors.email)}
                helperText={touched.email && errors.email}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <IoMdMail size={24} />
                    </InputAdornment>
                  ),
                }}
              />
            </Stack>

            <Stack gap={0.5} width={1}>
              <Typography
                variant="overline"
                color="text.primary"
                htmlFor="password"
                component="label"
              >
                Password
              </Typography>
              <TextField
                id="password"
                fullWidth
                autoComplete="current-password"
                type={showPassword ? 'text' : 'password'}
                {...getFieldProps('password')}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <MdLock size={24} />
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        edge="end"
                        onClick={() => setShowPassword((prev) => !prev)}
                      >
                        {showPassword ? (
                          <MdOutlineVisibility size={24} />
                        ) : (
                          <MdOutlineVisibilityOff size={24} />
                        )}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
                error={Boolean(touched.password && errors.password)}
                helperText={touched.password && errors.password}
              />
            </Stack>
          </Stack>

          <Stack
            direction="row"
            alignItems="center"
            justifyContent="space-between"
            sx={{ my: 2 }}
          >
            <FormControlLabel
              control={
                <Checkbox
                  {...getFieldProps('remember')}
                  checked={values.remember}
                />
              }
              label="Remember me"
            />
            <Link
              component={RouterLink}
              variant="subtitle2"
              href="/auth/forget-password"
            >
              Forgot password
            </Link>
          </Stack>

          <Button
            fullWidth
            size="large"
            type="submit"
            variant="contained"
            loading={loading}
          >
            login
          </Button>

          <Typography variant="subtitle2" mt={3} textAlign="center">
            Don{`'`}t have an account? &nbsp;
            <Link
              href={`/auth/register${redirect ? '?redirect=' + encodeURIComponent(redirect) : ''}`}
              component={RouterLink}
            >
              Register
            </Link>
          </Typography>
        </Form>
      </FormikProvider>
    </>
  );
}
