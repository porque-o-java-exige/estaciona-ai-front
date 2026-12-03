# Cookie consent (`app-cookie-consent`)

**Camada:** organism<br>
**Arquivos:** `cookie-consent.ts`, `cookie-consent.html`, `cookie-consent.scss`

## Responsabilidade

Apresenta o aviso de cookies e permite aceitar todos, rejeitar cookies opcionais ou configurar a preferência de medição de uso. O componente encaminha as escolhas para `CookieConsentService`; ele não integra uma ferramenta de análise.

## Composição e comportamento

O componente usa `RouterLink` para encaminhar à política em `/cookies`. A preferência necessária não pode ser desativada. As ações para aceitar, rejeitar ou salvar a escolha atualizam o serviço, que persiste as preferências em um cookie do navegador.

`App` inclui este componente globalmente. O serviço responsável pela persistência e pela leitura das preferências está em `src/app/services/cookie-consent.service.ts`; seu comportamento tem cobertura em `cookie-consent.service.spec.ts`.

## API

Não possui inputs ou outputs. A interface e as ações são controladas por `CookieConsentService`.

## Uso

O componente já é renderizado pela aplicação raiz. Não é necessário adicioná-lo individualmente às páginas.
