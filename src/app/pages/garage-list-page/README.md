# Garage list page (`app-garage-list-page`)

**Rota:** sem rota própria na configuração atual<br>
**Arquivos:** `garage-list-page.ts`, `garage-list-page.html`, `garage-list-page.scss`, `garage-list-page.spec.ts`

## Responsabilidade

Apresenta o catálogo filtrado de garagens, contagem de resultados, filtros e estado vazio com opção de limpar filtros.

## Composição e estado

Usa `app-filter-tabs`, `app-garage-card`, `app-button` e `app-footer`. Dados e estado de busca/seleção vêm de `GarageService`.

Ao abrir diretamente a rota, também inicia a busca de garagens próximas; o serviço evita chamadas duplicadas quando a tela inicial já carregou os dados.

## Interações

- Alterar uma opção chama `setActiveFilter`.
- Selecionar um card chama `selectGarage` e permite abrir os detalhes.
- Limpar filtros remove a busca e retorna a opção `Todas`.

## Testes

`garage-list-page.spec.ts` cobre catálogo, filtros e estado vazio. Execute com `npm test -- --watch=false`.

O componente não é associado a uma rota em `src/app/app.routes.ts`; atualmente `/list` redireciona para `/home`.
