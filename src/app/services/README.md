# Pasta `services`

Contém serviços Angular singleton que compartilham estado e operações entre componentes e páginas. Os serviços atuais mantêm os dados no frontend e não constituem uma camada de acesso a uma API de backend.

| Arquivo | Responsabilidade |
|---|---|
| `auth.service.ts` | Estado do usuário, veículos, garagens próprias e preferências da conta |
| `booking.service.ts` | Reservas, seleção e estado associado aos fluxos de cobrança/pagamento |
| `chat.service.ts` | Conversas, mensagens e estado da thread selecionada |
| `cookie-consent.service.ts` | Leitura e gravação das preferências de cookies no navegador |
| `cookie-consent.service.spec.ts` | Testes do serviço de consentimento |
| `feedback.service.ts` | Mensagens temporárias de sucesso e erro |
| `garage.service.ts` | Dados de garagens, busca, filtros e seleção |

Os dados de demonstração e sinais expostos por cada serviço são descritos no código correspondente. Ao adicionar persistência remota, mantenha essa responsabilidade explícita e não trate os dados locais atuais como informação de produção.
