# FlySmart — Ficha de acompanhamento

## Objectivo

Transformar `flysmarnvo.demo.ao` num portal funcional de voos, integrado directamente com Duffel para aeroportos, ofertas, revalidação e reservas. O Konekta permanece um projecto independente.

## Arquitectura aprovada

- **FlySmart (Next.js):** experiência pública, API server-side Duffel, pesquisa, resultados, detalhe, conta e checkout.
- **Persistência:** MySQL para pedidos de reserva; autenticação e área de cliente na fase seguinte.
- **Integração:** o browser fala apenas com `/api/flights/*`; as rotas do servidor falam com Duffel. Nenhuma chave chega ao browser.

## Estado actual

| Área | Estado | Nota |
| --- | --- | --- |
| UI FlySmart | Concluída nesta fase | Homepage, destinos, resultados e resumo de reserva actualizados. |
| Duffel no FlySmart | Operacional | Sugestões, pesquisa e revalidação são server-side. |
| Pesquisa real FlySmart | Operacional | Dados reais Duffel, 10 resultados por página. |
| Reservas e revalidação | Em implementação | Oferta é revalidada; pedido pendente é guardado em MySQL e associado ao cliente autenticado. |
| Perfil e histórico do cliente | Em implementação | Perfil, histórico e detalhe de pedidos usam APIs autenticadas/MySQL; restantes dados de viagem continuam a ser solicitados no checkout. |
| Pagamentos reais | Bloqueado intencionalmente | Apenas sandbox após aprovação. |
| WhatsApp/CRM | Planeado | Depois da reserva sandbox. |

## Fases de implementação

### Fase 1 — Integração segura e pesquisa real

- [x] Criar rotas API Next.js protegidas para sugestões e pesquisa Duffel.
- [x] Aplicar validação de entrada e tratamento de erros.
- [x] Ligar autocomplete e pesquisa FlySmart à API real.
- [x] Remover dependência dos mocks no fluxo público de pesquisa.

### Fase 2 — Resultados e detalhe

- [x] Normalizar ofertas para o modelo de cartões FlySmart.
- [x] Manter 10 ofertas por página, filtros e ordenação.
- [x] Mostrar bagagem e condições disponíveis da oferta.
- [x] Revalidar oferta antes de criar pedido de reserva.

### Fase 3 — Reserva e pagamento sandbox

- [x] Formulário de viajantes e contacto validado.
- [x] Criar pedido FlySmart sem emitir bilhete.
- [ ] Ligar checkout sandbox e webhooks.
- [ ] Enviar confirmação e criar lead operacional.

### Fase 4 — Conta, CRM e WhatsApp

- [x] Perfil de cliente e histórico/detalhe dos seus próprios pedidos de reserva.
- [ ] Área de cliente com pesquisas guardadas, documentos e preferências.
- [ ] Criar CRM operacional FlySmart para lead, reserva e pagamento.
- [ ] Automatizar follow-up Kiesse/WhatsApp com consentimento.

### Fase 5 — Qualidade e lançamento

- [ ] Testes sandbox ponta a ponta.
- [ ] Testes mobile, acessibilidade, erros e expiração de oferta.
- [ ] Backups, rollback, observabilidade e revisão de segurança.
- [ ] Aprovação explícita antes de pagamentos e emissão reais.

## Regra de segurança

Nenhuma chave Duffel, pagamento ou serviço interno é enviada para o browser, colocada no Git ou mostrada neste ficheiro.
