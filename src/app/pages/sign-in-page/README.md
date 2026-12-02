# Sign in page (`app-sign-in-page`)

**Rota:** `/sign-in` (também destino da rota raiz e do fallback)  
**Arquivos:** `sign-in-page.ts`, `sign-in-page.html`, `sign-in-page.scss`, `sign-in-page.spec.ts`

## Responsabilidade

Autentica por e-mail e senha usando o endpoint `POST /auth/login`.
A URL base padrão da API é `https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net`, conforme o OpenAPI.

## Composição

Usa `app-logo`, `app-input`, `app-button`, `ReactiveFormsModule` e `RouterLink`.

## Interações

- O formulário tipado valida e-mail e senha antes de chamar `AuthService.login`.
- Em sucesso, o token e os dados básicos do usuário são persistidos por sete dias e a página navega para `/home`.
- A opção visual do Google inicia uma sessão local de demonstração persistida no `localStorage`; ela não realiza OAuth.
- Erros HTTP 401 e 400 são apresentados no formulário; erros de rede/servidor recebem mensagem amigável.
- Link de cadastro navega para `/sign-up`.

## Testes

`sign-in-page.spec.ts` cobre renderização e ações de autenticação. Execute com `npm test -- --watch=false`.
