export const FINANCING = 'viaja_ja_pague_depois';
export const MULTICAIXA = 'multicaixa_express';

export const flightPaymentMethods = [
  { key: FINANCING, label: 'Viaja Já, Pague Depois', description: 'Registe o pedido de financiamento para análise.' },
  { key: MULTICAIXA, label: 'Multicaixa Express', description: 'Obtenha uma referência Multicaixa em modo de teste.' },
];

export const bookingStatusLabels = {
  pending_contact: 'A aguardar contacto',
  financing_pending: 'Pedido de financiamento registado',
  sandbox_reference_pending: 'Referência de teste em preparação',
  awaiting_sandbox_payment: 'A aguardar pagamento de teste',
  sandbox_payment_confirmed: 'Pagamento de teste confirmado',
  sandbox_payment_review: 'Pagamento de teste em revisão',
};
