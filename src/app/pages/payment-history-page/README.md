# Payment history page (`app-payment-history-page`)

**Rota:** `/payment/history`<br>
**Arquivos:** `payment-history-page.ts`, `payment-history-page.html`, `payment-history-page.scss`

## Responsabilidade

Lista os pagamentos associados às reservas e mostra o status, o valor, a garagem e o período de cada item. Quando não há itens, exibe uma mensagem de estado vazio.

## Dados e comportamento

A página lê a lista `bookings` de `BookingService` e formata os valores para exibição com vírgula decimal. O link de retorno leva à rota `/payment`.

Os dados são fornecidos pelo serviço Angular da aplicação; a tela não consulta diretamente um provedor de pagamentos.

## Composição

Usa `RouterLink` para navegação e o componente compartilhado `Footer`.

## Uso

A rota é declarada em `src/app/app.routes.ts`. Acesse `/payment/history` a partir da aplicação em execução.
