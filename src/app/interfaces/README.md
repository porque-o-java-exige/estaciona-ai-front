# Pasta `interfaces`

Define os tipos compartilhados usados para representar dados da aplicação. Os arquivos não implementam regras de serviço nem fazem chamadas de rede.

| Arquivo | Tipos principais |
|---|---|
| `booking.interface.ts` | Reservas, filtros, status, cobrança e meios de pagamento |
| `chat.interface.ts` | Conversas, mensagens e estado de contato |
| `country.interface.ts` | Dados de país usados pelo campo de telefone |
| `garage.interface.ts` | Garagens, disponibilidade e posição de mapa |
| `search-result-item.interface.ts` | Item de resultado de busca |
| `user.interface.ts` | Usuário, autenticação, veículos, garagens próprias e preferências |
| `index.ts` | Reexporta tipos selecionados para importação centralizada |

`chat.interface.ts` é importado diretamente pelos módulos que o utilizam e não é reexportado por `index.ts`. Ao adicionar um tipo, mantenha o barrel atualizado quando fizer sentido para os consumidores.
