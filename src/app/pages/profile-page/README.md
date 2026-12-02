# Profile page (`app-profile-page`)

**Rota:** `/profile`  
**Arquivos:** `profile-page.ts`, `profile-page.html`, `profile-page.scss`, `profile-page.spec.ts`

## Responsabilidade

Apresenta perfil, carteira e gerenciamento de conta; coordena edição de dados e recarga da carteira por diálogos.

## Composição e estado

Usa `app-profile-overview` e `app-profile-tabs-content`. Lê e atualiza `AuthService`; formulários de edição e recarga são controlados pela página com `FormsModule`.

## Interações

- Editar perfil preenche os valores atuais e chama `updateProfile` ao salvar.
- Recarregar carteira inicia no valor de R$ 50 e chama `rechargeWallet` ao confirmar.
- A aba de veículos usa `VehicleService` e o diálogo existente para listar, cadastrar, editar e excluir veículos; em sessão mock, as alterações permanecem locais.
- O formulário de veículo usa Reactive Forms, valida os campos do contrato e normaliza placas antes de persistir.
- Fechar ou cancelar o diálogo não grava alterações.

## Testes

`profile-page.spec.ts` cobre exibição, diálogos e ações do perfil; `profile-tabs-content.spec.ts` cobre o fluxo de veículos. Execute com `npm test -- --watch=false --include=src/app/components/organisms/profile-tabs-content/profile-tabs-content.spec.ts`.
