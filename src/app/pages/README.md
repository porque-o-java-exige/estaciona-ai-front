# Pasta `pages`

Contém as telas associadas às rotas da aplicação. Cada página fica em sua própria pasta, normalmente com componente TypeScript, template HTML, estilos SCSS, testes e README.

| Pasta | Rota(s) |
|---|---|
| [`account-page/`](account-page/README.md) | `/profile/account` |
| [`booking-page/`](booking-page/README.md) | `/booking` |
| [`chat-page/`](chat-page/README.md) | `/chat`, `/chat/mensagens`, `/chat/:id` |
| [`coming-soon-page/`](coming-soon-page/README.md) | `/profile/coming-soon` |
| [`garage-details-page/`](garage-details-page/README.md) | `/list/details`, `/list/:id` |
| [`garage-list-page/`](garage-list-page/README.md) | Componente de catálogo sem rota própria na configuração atual |
| [`home-page/`](home-page/README.md) | `/home` |
| [`legal-page/`](legal-page/README.md) | `/privacy`, `/terms`, `/cookies` |
| [`payment-history-page/`](payment-history-page/README.md) | `/payment/history` |
| [`payment-page/`](payment-page/README.md) | `/payment`, `/payment/pix` |
| [`profile-page/`](profile-page/README.md) | `/profile` |
| [`sign-in-page/`](sign-in-page/README.md) | `/sign-in` e rota inicial |
| [`sign-up-page/`](sign-up-page/README.md) | `/sign-up` |

As rotas são configuradas em `src/app/app.routes.ts`. Hoje `/list` redireciona para `/home`; `GarageListPage` continua disponível como componente e possui testes, mas não está associado a uma rota. Esta pasta contém as telas; elementos compartilháveis entre telas ficam em `components/`.
