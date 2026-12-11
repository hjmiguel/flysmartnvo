# FlySmart — Ficha de acompanhamento

## Objectivo

Transformar `flysmarnvo.demo.ao` num portal funcional de voos, integrado directamente com Duffel para aeroportos, ofertas, revalidação e reservas. O Konekta permanece um projecto independente.

## Arquitectura aprovada

- **FlySmart (Next.js):** experiência pública, API server-side Duffel, pesquisa, resultados, detalhe, conta e checkout.
- **Persistência:** MySQL/Prisma para utilizadores, pesquisas, reservas e operação.
- **Integração:** o browser fala apenas com `/api/flights/*`; as rotas do servidor falam com Duffel. Nenhuma chave chega ao browser.

## Estado actual

| Área | Estado | Nota |
| --- | --- | --- |
| UI FlySmart | Em progresso | Homepage e lista visual actualizadas; dados ainda mock. |
| Duffel no FlySmart | Em implementação | Rotas seguras de sugestões e ofertas em construção. |
| Pesquisa real FlySmart | Em implementação | Directa, através de API server-side. |
| Reservas e revalidação | Por iniciar | Não activar emissão nesta fase. |
| Pagamentos reais | Bloqueado intencionalmente | Apenas sandbox após aprovação. |
| WhatsApp/CRM | Planeado | Depois da reserva sandbox. |

## Fases de implementação

### Fase 1 — Integração segura e pesquisa real

- [ ] Criar rotas API Next.js protegidas para sugestões e pesquisa Duffel.
- [ ] Aplicar validação de entrada, limites e tratamento de erros.
- [ ] Ligar autocomplete e pesquisa FlySmart à API real.
- [ ] Remover dependência dos mocks no fluxo público de pesquisa.

### Fase 2 — Resultados e detalhe

- [ ] Normalizar ofertas para o modelo de cartões FlySmart.
- [ ] Manter 10 ofertas por página, filtros e ordenação.
- [ ] Mostrar bagagem, regras e validade da oferta.
- [ ] Revalidar oferta antes de criar pedido de reserva.

### Fase 3 — Reserva e pagamento sandbox

- [ ] Formulário de viajantes e contacto validado.
- [ ] Criar pedido FlySmart sem emitir bilhete.
- [ ] Ligar checkout sandbox e webhooks.
- [ ] Enviar confirmação e criar lead operacional.

### Fase 4 — Conta, CRM e WhatsApp

- [ ] Área de cliente com pesquisas e reservas.
- [ ] Criar CRM operacional FlySmart para lead, reserva e pagamento.
- [ ] Automatizar follow-up Kiesse/WhatsApp com consentimento.

### Fase 5 — Qualidade e lançamento

- [ ] Testes sandbox ponta a ponta.
- [ ] Testes mobile, acessibilidade, erros e expiração de oferta.
- [ ] Backups, rollback, observabilidade e revisão de segurança.
- [ ] Aprovação explícita antes de pagamentos e emissão reais.

## Regra de segurança

Nenhuma chave Duffel, pagamento ou serviço interno é enviada para o browser, colocada no Git ou mostrada neste ficheiro.
