# Pasta `src/app`

Reúne o código da aplicação Angular: componente raiz, configuração de provedores, rotas, telas e módulos compartilhados.

| Pasta/arquivo | Conteúdo |
|---|---|
| `app.ts`, `app.html`, `app.scss` | Shell raiz: navegação, conteúdo roteado, consentimento de cookies e mensagens de feedback |
| `app.config.ts` | Provedores globais, incluindo o roteador |
| `app.routes.ts` | Mapeamento de caminhos para páginas |
| `components/` | Componentes de interface reutilizáveis, organizados por camada |
| `pages/` | Telas da aplicação; cada pasta possui seu próprio README |
| `services/` | Estado e operações compartilhados entre as telas |
| `interfaces/` | Tipos TypeScript usados pelos componentes e serviços |
| `app.spec.ts` | Testes do componente raiz |

Os READMEs nas pastas filhas descrevem o conteúdo de cada módulo e, quando aplicável, seus componentes ou páginas.
