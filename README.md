<p align="center">
  <img src="src/assets/logos/svg/estaciona-ai-symbol.svg" alt="Símbolo Estaciona AI" width="100">
</p>

<h1 align="center">Estaciona AI</h1>

<p align="center">
  Encontre, compare e reserve vagas de estacionamento em uma experiência simples e integrada.
</p>

<p align="center">
  <a href="https://estaciona-ai-front.vercel.app/">Abrir o site</a> ·
  <a href="https://github.com/porque-o-java-exige/estaciona-ai-mobile/releases/download/latest/estaciona-ai-app.apk">Baixar APK Android</a> ·
  <a href="https://github.com/porque-o-java-exige/estaciona-ai">Repositório do projeto</a> ·
  <a href="https://github.com/porque-o-java-exige/estaciona-ai-front">Código do frontend</a>
</p>

## Sobre o projeto

O Estaciona AI é uma plataforma de demonstração para aproximar motoristas e pessoas que disponibilizam vagas. A proposta é permitir que o motorista encontre opções próximas, consulte os detalhes de uma garagem, faça uma reserva e acompanhe o pagamento em um só lugar.

Este repositório contém a aplicação web frontend. As telas e os fluxos são navegáveis, mas os dados vêm de serviços locais de demonstração: **não há integração com autenticação, API, banco de dados ou provedor de pagamentos neste frontend**. Os valores, usuários, garagens, reservas e conversas exibidos não representam transações reais. Não insira dados pessoais ou financeiros reais.

## Acesse o projeto

| Plataforma | Link |
|---|---|
| Aplicação web | [estaciona-ai-front.vercel.app](https://estaciona-ai-front.vercel.app/) |
| Aplicativo Android (APK) | [Baixar estaciona-ai-app.apk](https://github.com/porque-o-java-exige/estaciona-ai-mobile/releases/download/latest/estaciona-ai-app.apk) |
| Repositório relacionado do projeto | [porque-o-java-exige/estaciona-ai](https://github.com/porque-o-java-exige/estaciona-ai) |
| Código-fonte do frontend web | [porque-o-java-exige/estaciona-ai-front](https://github.com/porque-o-java-exige/estaciona-ai-front) |
| Código-fonte do aplicativo mobile | [porque-o-java-exige/estaciona-ai-mobile](https://github.com/porque-o-java-exige/estaciona-ai-mobile) |

O APK é distribuído pela release `latest` do repositório mobile. Consulte o repositório mobile para obter informações sobre a versão e as instruções específicas de instalação.

## Funcionalidades demonstradas

- **Acesso e cadastro:** telas de entrada e criação de conta.
- **Busca de vagas:** campo de busca, mapa, filtros e cartões com informações de garagens próximas.
- **Detalhes da garagem:** fotos, endereço, disponibilidade, características, avaliações e contato com o anfitrião.
- **Reservas:** listagem com filtros por status e acesso ao pagamento de uma reserva.
- **Pagamento:** simulação de cobrança por hora ou diária, seleção de reserva e opções de PIX, cartão ou carteira.
- **PIX:** exibição do código de pagamento, ação de copiar e fluxo de cancelamento.
- **Conversas:** lista de conversas e envio de mensagens de demonstração.
- **Perfil e conta:** dados de usuário, veículos, garagens, carteira e atalhos para outras áreas.
- **Privacidade:** páginas de privacidade, termos e cookies, além das preferências locais de consentimento.

As telas de pagamento não cobram valores, o PIX não liquida transações e as conversas não são enviadas a outros usuários. Esses fluxos servem para demonstrar a experiência da interface.

## Telas do projeto

As imagens abaixo estão no repositório e mostram exemplos das telas em formatos desktop e mobile.

| Início — desktop | Início — mobile |
|---|---|
| ![Tela inicial desktop com mapa e vagas próximas](./src/assets/screens/home/desktop/home.png) | ![Tela inicial mobile com mapa e navegação](./src/assets/screens/home/mobile/garage-map.png) |

| Reservas — desktop | Reservas — mobile |
|---|---|
| ![Tela desktop de reservas com filtros e cartões](./src/assets/screens/booking/desktop/bookings.png) | ![Tela mobile de reservas com filtros e cartões](./src/assets/screens/booking/mobile/reservations.png) |

| Pagamento — mobile | PIX — mobile |
|---|---|
| ![Tela mobile de checkout](./src/assets/screens/payment/mobile/checkout.png) | ![Tela mobile com código PIX](./src/assets/screens/payment/mobile/pix-code.png) |

| Conversas — desktop | Perfil — desktop |
|---|---|
| ![Tela desktop de conversas e mensagens](./src/assets/screens/chat/desktop/chat.png) | ![Tela desktop de perfil com carteira e atalhos](./src/assets/screens/profile/desktop/profile-general.png) |

## Tecnologias

- Angular 22 com componentes standalone e Angular Router
- TypeScript 6
- SCSS para estilos globais e estilos encapsulados por componente
- RxJS para integração reativa usada pelo Angular
- Vitest e Angular CLI para testes

### Organização da aplicação

- `src/app/pages/`: telas associadas às rotas.
- `src/app/components/`: componentes reutilizáveis divididos em atoms, molecules e organisms.
- `src/app/services/`: estado e dados de demonstração usados pelos fluxos.
- `src/app/interfaces/`: tipos compartilhados da aplicação.
- `src/assets/`: imagens, ícones, logos e referências visuais.
- `src/styles/`: reset, variáveis e estilos globais.

Cada módulo tem um README local com mais detalhes sobre o conteúdo:

- [Código-fonte `src/`](src/README.md)
- [Aplicação e roteamento](src/app/README.md)
- [Componentes e camadas](src/app/components/README.md)
- [Páginas e rotas](src/app/pages/README.md)
- [Serviços](src/app/services/README.md)
- [Interfaces TypeScript](src/app/interfaces/README.md)
- [Estilos globais](src/styles/README.md)

## Rotas web

| Rota | Conteúdo |
|---|---|
| `/sign-in` e `/sign-up` | Entrada e cadastro |
| `/home` | Início, mapa e busca de garagens |
| `/list/:id` | Detalhes da garagem |
| `/booking` | Reservas |
| `/payment` e `/payment/pix` | Checkout e etapa PIX |
| `/payment/history` | Histórico de pagamentos |
| `/chat`, `/chat/:id` | Conversas |
| `/profile` e `/profile/account` | Perfil e conta |
| `/privacy`, `/terms`, `/cookies` | Documentos legais |

A rota inicial `/` redireciona para `/sign-in`. A rota `/list` redireciona para `/home`.

## Executar localmente

### Pré-requisitos

- Node.js em uma versão compatível com Angular 22.
- npm 12, indicado no campo `packageManager` de `package.json`.

### Instalar e iniciar

Na raiz do repositório:

```bash
npm ci
npm start
```

O servidor de desenvolvimento normalmente fica disponível em [http://localhost:4200](http://localhost:4200).

### Testes e build

```bash
# Executar testes sem modo interativo
npm test -- --watch=false

# Gerar build de produção
npm run build
```

## Participantes

Perfis públicos listados como contribuidores do repositório frontend no GitHub:

| Foto | GitHub |
|:---:|:---|
| <a href="https://github.com/BielVereda"><img src="https://avatars.githubusercontent.com/u/165197600?v=4" width="100" height="100" style="border-radius:50%;object-fit:cover" alt="Foto de perfil de BielVereda"></a> | [@BielVereda](https://github.com/BielVereda) |
| <a href="https://github.com/GoBrazill"><img src="https://avatars.githubusercontent.com/u/196649900?v=4" width="100" height="100" style="border-radius:50%;object-fit:cover" alt="Foto de perfil de GoBrazill"></a> | [@GoBrazill](https://github.com/GoBrazill) |
| <a href="https://github.com/GabrielLima1534"><img src="https://avatars.githubusercontent.com/u/197594995?v=4" width="100" height="100" style="border-radius:50%;object-fit:cover" alt="Foto de perfil de GabrielLima1534"></a> | [@GabrielLima1534](https://github.com/GabrielLima1534) |
| <a href="https://github.com/srjuninn"><img src="https://avatars.githubusercontent.com/u/196640070?v=4" width="100" height="100" style="border-radius:50%;object-fit:cover" alt="Foto de perfil de srjuninn"></a> | [@srjuninn](https://github.com/srjuninn) |
| <a href="https://github.com/RodrigoJPSilva"><img src="https://avatars.githubusercontent.com/u/196651178?v=4" width="100" height="100" style="border-radius:50%;object-fit:cover" alt="Foto de perfil de RodrigoJPSilva"></a> | [@RodrigoJPSilva](https://github.com/RodrigoJPSilva) |

## Contribuir

1. Faça um fork ou clone o repositório.
2. Crie uma branch para sua alteração.
3. Mantenha componentes e páginas seguindo os padrões e a organização existentes.
4. Execute os testes e o build antes de abrir um pull request.
5. Atualize os READMEs relacionados quando mudar a responsabilidade ou o uso de um módulo.