# Legal page (`app-legal-page`)

**Rotas:** `/privacy`, `/terms`, `/cookies`<br>
**Arquivos:** `legal-page.ts`, `legal-page.html`, `legal-page.scss`

## Responsabilidade

Exibe a política de privacidade, os termos de serviço ou a política de cookies. A rota seleciona o documento por meio do dado `document` configurado em `app.routes.ts`.

## Composição e comportamento

O conteúdo dos documentos é definido em `LEGAL_DOCUMENTS`, no próprio `legal-page.ts`, e apresentado em seções. A página inclui o rodapé compartilhado e, na rota `/cookies`, oferece um atalho para abrir as preferências de cookies.

As informações legais ainda contêm trechos que precisam ser confirmados antes de uma publicação comercial. Revise o conteúdo e os dados de contato com os responsáveis antes de tratá-los como orientação jurídica final.

## Dependências

- `Footer`, para o rodapé da página.
- `CookieConsentService`, para abrir as preferências na política de cookies.
- `ActivatedRoute`, para selecionar o documento associado à rota.

## Uso

A página é registrada em `src/app/app.routes.ts`. Para alterar um documento, atualize as seções correspondentes em `LEGAL_DOCUMENTS` e mantenha os valores da rota sincronizados com as chaves dos documentos.
