export const FINANCING = 'viaja_ja_pague_depois';
export const MULTICAIXA = 'multicaixa_express';

export const flightPaymentMethods = [
  { key: FINANCING, label: 'Viaja Já, Pague Depois', description: 'Registe o pedido de financiamento para análise.' },
  { key: MULTICAIXA, label: 'Multicaixa por referência', description: 'Obtenha uma referência Multicaixa em modo de teste.' },
];

export const bookingStatusLabels = {
  hold_preparing: 'A preparar a pré-reserva',
  hold_review: 'Pré-reserva em revisão',
  financing_approved: 'Financiamento aprovado',
  financing_declined: 'Financiamento recusado',
  ticketing_pending: 'Emissão em curso',
  ticketing_review: 'Emissão em revisão',
  ticket_issued: 'Bilhete de teste emitido',
  pending_contact: 'A aguardar contacto',
  financing_pending: 'Pedido de financiamento registado',
  sandbox_reference_pending: 'Referência de teste em preparação',
  awaiting_sandbox_payment: 'A aguardar pagamento de teste',
  sandbox_payment_confirmed: 'Pagamento de teste confirmado',
  sandbox_payment_review: 'Pagamento de teste em revisão',
};
