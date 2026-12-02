# Payment page (`app-payment-page`)

**Rotas:** `/payment`, `/payment/pix`  
**Arquivos:** `payment-page.ts`, `payment-page.html`, `payment-page.scss`, `payment-page.spec.ts`

## Responsabilidade

Cria reservas e coordena cobrança por dia ou hora, cálculo do total, escolha do meio de pagamento e etapa PIX.

## Composição e estado

Usa `app-payment-garage-card`, `app-payment-checkout`, `app-pix-payment-card` e `app-footer`. `BookingService` mantém reservas, duração, valores e métodos; `VehicleService` carrega os veículos disponíveis.

## Interações

- `garageId` em query params inicia a criação de uma reserva para a garagem selecionada.
- O formulário requer veículo, modalidade e um intervalo de data/hora válido. A estimativa é calculada localmente; reservas com veículo da API são criadas por `POST /bookings`.
- A reserva iniciada nos detalhes da garagem já chega aqui criada e selecionada; o usuário escolhe qual reserva pendente deseja pagar.
- Veículos, garagens e reservas de demonstração permanecem locais e não enviam identificadores mockados à API.
- Reservas criadas pela API ou pelo fluxo de demonstração exibem e cobram o `totalAmount` da reserva selecionada.
- `bookingId` em query params seleciona uma reserva existente.
- `/payment/pix` ou `?pix=true` abre a etapa PIX.
- PIX exibe o código do serviço; cancelar retorna à seleção.
- Pagamento não PIX marca a reserva paga e retorna a `/booking`.

## Testes

`payment-page.spec.ts` cobre validação, criação de reservas e fluxos de cobrança. Execute com `npm test -- --watch=false --include=src/app/pages/payment-page/payment-page.spec.ts`.
