# Garage details page (`app-garage-details-page`)

**Rotas:** `/list/details?id=<id>` e `/list/:id`  
**Arquivos:** `garage-details-page.ts`, `garage-details-page.html`, `garage-details-page.scss`, `garage-details-page.spec.ts`, `booking-confirmation-modal/`

## Responsabilidade

Resolve a garagem selecionada, apresenta seus detalhes e coordena as ações de chat e reserva.

## Composição e estado

Usa `app-garage-details`, `app-booking-confirmation-modal`, `app-button` para voltar e `app-footer`. Resolve o identificador pelos query params ou pelo segmento da rota, consulta `GarageService` e coordena as reservas com `BookingService` e `VehicleService`.

Ao resolver um ID, `GarageService` busca em paralelo `GET /garages/{id}`, `GET /garages/{garageId}/rating` e `GET /garages/{garageId}/reviews?page=0&size=10&sort=createdAt,desc`. A página da lista usa `garageId` e a página de busca próxima usa `id`; o serviço normaliza ambos para o identificador do modelo da tela. Os dados da galeria, comodidades, nota e avaliações ficam disponíveis em Signals.

Garagens do catálogo mockado são resolvidas localmente, sem chamadas à API, permitindo testar também a navegação até detalhes e reserva quando o backend não está disponível.

## Interações

- Chat navega para `/chat?garageId=<id>`.
- A modalidade por hora ou por dia é escolhida nos detalhes da garagem.
- Adicionar a reservas abre a confirmação. O modo por hora permite escolher de 1 a 24 horas; o modo diário permite escolher datas futuras não consecutivas.
- A confirmação cria uma reserva por período selecionado usando `POST /bookings` (ou uma reserva local para garagem/veículo mock) e navega para `/payment`, onde o usuário escolhe qual reserva pagar. Cada dia selecionado gera uma reserva diária independente. Se apenas algumas datas forem aceitas, as reservas criadas continuam disponíveis para pagamento e as demais falhas são informadas.
- O link de retorno leva a `/list`.

## Testes

`garage-details-page.spec.ts` cobre criação e ações da página. Execute com `npm test -- --watch=false`.
