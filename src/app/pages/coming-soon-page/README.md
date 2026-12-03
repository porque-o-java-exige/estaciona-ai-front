# Coming soon page (`app-coming-soon-page`)

**Rota:** `/profile/coming-soon`<br>
**Arquivos:** `coming-soon-page.ts`, `coming-soon-page.html`, `coming-soon-page.scss`

## Responsabilidade

Informa que uma funcionalidade ainda não está disponível e oferece navegação de volta ao início da aplicação.

## Composição

A página é independente e usa `RouterLink` para as ações de navegação. A ilustração está em `src/assets/images/png/coming-soon-illustration.png`, e o botão de retorno usa `src/assets/icons/svg/chevron-left-icon.svg`.

## Uso

A rota é declarada em `src/app/app.routes.ts`. Funcionalidades indisponíveis podem apontar para essa página até que seus fluxos estejam implementados.
