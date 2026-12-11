'use client';

import React from 'react';
import { Alert, Box, Button, Card, CardContent, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useDispatch } from 'react-redux';
import { setLogin } from '@/lib/redux/slices/user';

const initialForm = { firstName: '', lastName: '', email: '', phone: '', gender: '' };

export default function AccountGeneral() {
  const dispatch = useDispatch();
  const [form, setForm] = React.useState(initialForm);
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState('');
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    fetch('/api/account/profile')
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        setForm(result.user);
        dispatch(setLogin(result.user));
      })
      .catch((requestError) => setError(requestError.message || 'Não foi possível carregar a conta.'))
      .finally(() => setLoading(false));
  }, [dispatch]);

  const change = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const save = async (event) => {
    event.preventDefault();
    setSaving(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/account/profile', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setForm(result.user); dispatch(setLogin(result.user)); setMessage('Dados da conta atualizados.');
    } catch (requestError) { setError(requestError.message || 'Não foi possível atualizar a conta.'); }
    finally { setSaving(false); }
  };

  return <Box component="form" onSubmit={save} my={3}><Card><CardContent><Stack spacing={3}>
    <Typography variant="h5">Dados da conta</Typography>
    {error ? <Alert severity="error">{error}</Alert> : null}
    {message ? <Alert severity="success">{message}</Alert> : null}
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, md: 6 }}><TextField required fullWidth label="Nome" name="firstName" value={form.firstName} onChange={change} disabled={loading || saving} /></Grid>
      <Grid size={{ xs: 12, md: 6 }}><TextField required fullWidth label="Apelido" name="lastName" value={form.lastName} onChange={change} disabled={loading || saving} /></Grid>
      <Grid size={{ xs: 12, md: 6 }}><TextField fullWidth label="Email" value={form.email} disabled helperText="O email de acesso não é alterado nesta área." /></Grid>
      <Grid size={{ xs: 12, md: 6 }}><TextField required fullWidth label="Telefone" name="phone" value={form.phone} onChange={change} disabled={loading || saving} /></Grid>
      <Grid size={{ xs: 12, md: 6 }}><TextField select fullWidth label="Género" name="gender" value={form.gender} onChange={change} disabled={loading || saving}><MenuItem value="">Prefiro não indicar</MenuItem><MenuItem value="male">Masculino</MenuItem><MenuItem value="female">Feminino</MenuItem><MenuItem value="other">Outro</MenuItem></TextField></Grid>
    </Grid>
    <Box><Button type="submit" variant="contained" disabled={loading || saving}>{saving ? 'A guardar…' : 'Guardar alterações'}</Button></Box>
  </Stack></CardContent></Card></Box>;
}
