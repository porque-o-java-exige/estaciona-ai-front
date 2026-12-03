# Booking page (`app-booking-page`)

**Rota:** `/booking`  
**Arquivos:** `booking-page.ts`, `booking-page.html`, `booking-page.scss`, `booking-page.spec.ts`

## Responsabilidade

Lista as reservas do usuário, permite filtrá-las por status e cancelar reservas ainda canceláveis.

## Composição e estado

Usa `app-filter-tabs`, `app-booking-card` e `app-footer`. `BookingService` carrega reservas da API e mantém os estados de carregamento, erro, seleção e filtro. A sessão mock ou indisponibilidade da API usa reservas locais de demonstração.

## Interações

- Seleção de um filtro chama `BookingService.setFilter`.
- Seleção de um card chama `BookingService.selectBooking`.
- O card fornece o link para `/payment?bookingId=<id>` para reservas existentes.
- O cancelamento atualiza a reserva pela API; em sessão mock, a alteração é local.
- Sem resultados, exibe estado vazio.

## Testes

`booking-page.spec.ts` valida renderização, filtros e interações. Execute com `npm test -- --watch=false --include=src/app/pages/booking-page/booking-page.spec.ts`.
