# Contexto do projeto — Estaciona Aí

Este arquivo orienta agentes de código, incluindo o Antigravity CLI. Consulte o código e o OpenAPI atuais antes de tomar decisões: este resumo pode ficar desatualizado.

## Instruções para agentes

- O foco principal do projeto é lógica de aplicação: TypeScript, estado, formulários e integração REST. Não faça alterações significativas de interface/layout sem solicitação explícita.
- Preserve mudanças locais existentes. Inspecione `git status` antes de editar e não reverta trabalho alheio.
- Use Angular standalone, Signals (`signal`, `computed`, `effect`) em serviços/componentes quando apropriado, RxJS e `HttpClient`.
- Use Reactive Forms com tipos e validações. Não adicione bibliotecas de estado como NgRx.
- Mantenha tipos explícitos, padrões e idioma usados pelo código; prefira mensagens em português para a interface.
- O `authGuard` e as rotas protegidas já existem. Não recrie nem altere guards, salvo pedido explícito.
- Não presuma que uma operação demonstrada com mocks foi persistida no backend.
- Antes de alterar endpoints, payloads ou respostas, confira [`.agents/memory/openapi.yaml`](./.agents/memory/openapi.yaml) e compare com o serviço consumidor.
- Não registre tokens, senhas ou credenciais de teste em código ou documentação.

## Tecnologias e comandos

- Aplicação web Angular standalone. Os pacotes principais `@angular/core`, `common`, `compiler`, `forms`, `platform-browser` e `router` estão na linha 22; o `@angular/cli` declarado está na linha 21.
- TypeScript 6, RxJS 7, SCSS puro (tokens do Figma documentados em [`DESIGN.md`](./DESIGN.md) e implementados em `src/styles/_variables.scss` e `src/styles/global.scss`), Leaflet + OpenStreetMap + Nominatim (`GeocodingService`); testes com o builder de testes do Angular e Vitest/jsdom.
- Scripts definidos em `package.json`:
  - `npm start` — servidor local Angular (normalmente `http://localhost:4200/`).
  - `npm run build` — build.
  - `npm test` — testes.
- No Windows/PowerShell, use `npm.cmd` se a política de execução bloquear `npm`.
- O build já passou em execuções recentes, mas pode emitir avisos de orçamento de bundle/SCSS. Confira a saída atual antes de atribuir um aviso à mudança.

## Organização do código

- `src/app/app.routes.ts`: rotas e proteção de acesso.
- `src/app/app.config.ts`: configuração do router e `HttpClient`, incluindo o interceptor.
- `src/app/pages/`: páginas por rota.
- `src/app/components/atoms`, `molecules`, `organisms`: componentes standalone reutilizáveis.
- `src/app/services/`: APIs, estado com Signals e regras compartilhadas.
- `src/app/interfaces/`: tipos de request/response e modelos da interface.
- `src/app/guards/`: guards existentes.
- `src/styles/`: estilos globais e variáveis.
- O `README.md` atual descreve uma estrutura Java/Spring Boot e está desatualizado para este repositório Angular. Use `package.json`, `angular.json` e `src/` como referência para o frontend.

## Rotas principais

- `/login` e `/sign-in`: autenticação; `/sign-up`: cadastro.
- `/home`, `/list/:id` e `/list/details`: início, mapa/garagens e detalhes.
- `/booking`, `/payment`, `/payment/pix` e `/payment/history`: reservas e pagamento.
- `/profile`, `/profile/account` e `/profile/coming-soon`: área de perfil.
- `/chat` e rotas filhas: conversa.
- `/privacy`, `/terms`, `/cookies`: páginas legais.
- A maioria das páginas funcionais usa `authGuard`; login/cadastro e páginas legais são públicas. Consulte `app.routes.ts` para a lista completa.

## API e autenticação

- A base é definida centralmente por `API_BASE_URL` em `src/app/services/api-base-url.ts` a partir de `src/environments/environment.ts`:
  - Produção (`ng build`): `https://estaciona-ai-app-dweefuc2eqckdwfn.brazilsouth-01.azurewebsites.net`.
  - Desenvolvimento local (`npm start` / `ng serve` com `development-serve`): `/api` (`src/environments/environment.development.ts`), redirecionado via `proxy.conf.json` para o backend no Azure (evitando CORS local).
- O contrato oficial disponível está em [`.agents/memory/openapi.yaml`](./.agents/memory/openapi.yaml). Os serviços montam as URLs a partir da base central.
- `AuthService` usa `POST /auth/login`, `POST /users` para cadastro e `POST /auth/logout`. O JWT e dados da sessão ficam no `localStorage`; a validade local é de 7 dias.
- `authInterceptor` anexa `Authorization: Bearer ...` às chamadas protegidas à API (tanto para base `/api` quanto absoluta). São tratadas como públicas: `POST /auth/login`, `POST /users`, `POST /users/forgot-password`, `PATCH /users/reset-password`, `GET /garages`, `GET /garages/nearby`, `GET /garages/{id}`, `/rating` e `/reviews` (mantendo `GET /garages/owner` protegido). Em `401` numa chamada protegida real, limpa a sessão e navega para `/login`; `403` não encerra a sessão.
- O OpenAPI declara `/garages/nearby` público e requer `lat`, `lng` e paginação (`radius`, `page`, `size`, sem `sort` para compatibilidade com a `nativeQuery` atual do backend). Em caso de erro ou indisponibilidade da API, o cliente usa fallback de garagens. Não atribua automaticamente erros desse endpoint ao token.
- `VehicleService`: `GET/POST /vehicles`, `PUT/DELETE /vehicles/{id}`.
- `GarageService`: lista (`GET /garages`), busca próxima, detalhes (`GET /garages/{id}`), avaliações (`GET /garages/{id}/rating` e `/reviews`).
- `BookingService`: `GET /bookings`, `GET /bookings/{id}`, `POST /bookings`, `PATCH /bookings/{id}/cancel`.
- O backend documenta respostas de erro principalmente por status HTTP. Há mapeadores de mensagens em `auth-error-message.ts` e `booking.service.ts`; mantenha esse tratamento ao adicionar chamadas.
- A especificação inclui endpoints de pagamento (`POST /payments` e `POST /payments/{id}/simulate-approval`), mas o fluxo atual da interface atualiza o status de pagamento localmente em `BookingService`. Não apresente o pagamento como integrado/persistido no backend sem verificar e implementar a chamada correspondente.

## Estado e modos mock

- Não há biblioteca externa de estado. `AuthService`, `GarageService`, `BookingService` e `VehicleService` mantêm estado reativo com Signals.
- A opção de entrar com usuário demo/Google é uma sessão mock local, não OAuth real. Não há JWT nessa sessão.
- Garagens têm dados iniciais/fallback. Geolocalização negada/indisponível, lista vazia ou falha da API pode levar a mocks.
- Veículos também podem usar fallback local, inclusive em sessão mock ou quando a carga da API falha.
- Reservas criadas em sessão mock — ou quando garagem/veículo vieram de mock — são mantidas localmente; IDs `mock-booking-*` não devem ser enviados ao backend.
- O `UserService` (`src/app/services/user-service.ts`) está atualmente apenas como stub (`apiUrl = ''`). A lógica existente de usuário/perfil está principalmente em `AuthService`; não presuma que `UserService` já integra a API.

## Fluxo de reserva atual

- Na página de detalhes da garagem, o usuário escolhe cobrança por hora ou por diária; “Adicionar a reservas” abre `BookingConfirmationModal`.
- A reserva por hora começa no momento atual e aceita de 1 a 24 horas.
- Na modalidade diária, o usuário seleciona um ou mais dias; cada dia selecionado gera uma reserva separada de meia-noite a meia-noite local.
- A seleção exige um veículo; o veículo principal é selecionado por padrão quando disponível.
- O total usa a tarifa horária/diária da garagem; quando a API retorna `totalAmount`, esse valor é a referência para a reserva correspondente.
- Após criar com sucesso, a aplicação navega para `/payment`, onde o usuário escolhe qual reserva pendente pagar.
- Operações em mocks não validam um POST real nem comprovam comportamento do backend.
- O modal de reserva tem rolagem própria e limite de altura `100vh`/`100dvh`; os dias do calendário devem permanecer centralizados sob os respectivos dias da semana.

## Pontos de atenção

- A API pode falhar independentemente do estado de login; preserve erros visíveis e fallbacks existentes, sem transformar falhas em sucesso silencioso.
- Verifique o estado atual dos testes antes de assumir uma falha como regressão. Uma execução anterior apontou divergência em teste antigo de avatar de garagem: a expectativa buscava `src`, enquanto a interface renderizava iniciais; confirme se ainda existe antes de mexer.
- Prefira mudanças pequenas e testes focados nos serviços/componentes alterados. Em documentação apenas, valide revisão do conteúdo e links relativos.
