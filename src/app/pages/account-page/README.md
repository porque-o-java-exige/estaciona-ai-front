# Account page (`app-account-page`)

**Rota:** `/profile/account`<br>
**Arquivos:** `account-page.ts`, `account-page.html`, `account-page.scss`

## Responsabilidade

Exibe a identidade do usuário, o saldo da carteira e atalhos para áreas da aplicação, como pagamentos, reservas, veículos e conversas.

## Dados e comportamento

A página lê os dados de usuário e o veículo principal de `AuthService`. O saldo é formatado para exibição com vírgula decimal. Os atalhos usam rotas do Angular; ações ainda não disponíveis encaminham para `/profile/coming-soon`.

## Assets

Usa ícones de `src/assets/icons/` e o avatar informado pelo usuário atual.

## Uso

A rota é declarada em `src/app/app.routes.ts`. O link de retorno leva à página `/profile`.
