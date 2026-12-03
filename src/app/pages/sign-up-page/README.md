# Sign up page (`app-sign-up-page`)

**Rota:** `/sign-up`  
**Arquivos:** `sign-up-page.ts`, `sign-up-page.html`, `sign-up-page.scss`, `sign-up-page.spec.ts`

## Responsabilidade

Apresenta o formulário reativo de criação de conta e envia os dados ao endpoint `POST /users`.

## Composição

Usa `app-logo`, `app-input`, `app-button`, `ReactiveFormsModule` e `RouterLink`. O input de telefone aplica seletor de país e máscara.

## Interações

- O formulário valida nome, e-mail, telefone e senha com 6 a 18 caracteres.
- O telefone é enviado como `phoneNumber`, conforme o DTO da API.
- Em sucesso HTTP 201, apresenta confirmação e navega para `/sign-in`.
- A opção visual do Google inicia uma sessão local de demonstração persistida no `localStorage`; ela não realiza OAuth.
- Erros HTTP 400/409 e erros de rede/servidor são apresentados no formulário.
- Link de retorno de conta existente navega para `/sign-in`.

## Testes

`sign-up-page.spec.ts` cobre renderização e ações de cadastro. Execute com `npm test -- --watch=false`.
