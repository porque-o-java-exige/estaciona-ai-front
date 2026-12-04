---
name: Estaciona.ai
description: Design system tokens and visual language for Estaciona.ai Web (Angular 22 + pure SCSS), synchronized with Figma Variable Collection (node-id=17-36) in src/styles/_variables.scss and src/styles/global.scss.
colors:
  primary: "#1E5BB7"
  primary-strong: "#154895"
  primary-hover: "#2266CF"
  primary-accent: "#5E93E5"
  primary-soft: "#CCE2FF"
  primary-active: "#C0DCFF"
  primary-subtle: "#D3E2F8"
  surface-page: "#FAFAFA"
  surface-page-subtle: "#F4F4F4"
  surface-card: "#FFFFFF"
  surface-elevated: "#F8F8F8"
  surface-input: "#F6F6F6"
  surface-muted: "#E6E6E6"
  text-strong: "#121212"
  text-primary: "#272727"
  text-secondary: "#3C3C3C"
  text-body: "#676767"
  text-muted: "#7C7C7C"
  text-placeholder: "#919191"
  text-on-brand: "#FAFAFA"
  border-subtle: "#EEEEEE"
  border-neutral: "#D0D0D0"
  border-brand: "#9EC8FF"
  status-success: "#26DA97"
  status-success-strong: "#34CCA4"
  status-success-bg: "#D3F8EA"
  status-warning: "#F59E0B"
  status-warning-bg: "#FDECCE"
  status-danger: "#D53B55"
  status-danger-bg: "#F6D5DB"
  dark-surface-page: "#111827"
  dark-surface-card: "#1F2937"
  dark-surface-elevated: "#273449"
  dark-surface-input: "#182332"
  dark-primary: "#2563EB"
  dark-text-strong: "#F8FAFC"
  dark-text-primary: "#E5E7EB"
  dark-text-brand: "#93C5FD"
  dark-border-subtle: "#334155"
typography:
  brand-logo:
    fontFamily: Fugaz One
    fontSize: 24px
    fontWeight: 400
    lineHeight: 1.2
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: 700
    lineHeight: 1.2
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: 700
    lineHeight: 1.25
  headline-sm:
    fontFamily: Space Grotesk
    fontSize: 18px
    fontWeight: 500
    lineHeight: 1.3
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.4
  label-md:
    fontFamily: Space Grotesk
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.3
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: 600
    lineHeight: 1.2
  link-md:
    fontFamily: Roboto
    fontSize: 14px
    fontWeight: 500
    lineHeight: 1.4
rounded:
  sm: 8px
  md: 10px
  lg: 16px
  pill: 20px
  full: 9999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
  xl: 24px
  2xl: 32px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.text-on-brand}"
    typography: "{typography.label-md}"
    rounded: "{rounded.md}"
    padding: 12px
  button-back:
    backgroundColor: "{colors.surface-card}"
    textColor: "{colors.primary}"
    rounded: "{rounded.md}"
    width: 40px
    height: 40px
  input-field:
    backgroundColor: "{colors.surface-input}"
    textColor: "{colors.text-primary}"
    typography: "{typography.body-md}"
    rounded: "{rounded.sm}"
    height: 40px
  badge-status:
    typography: "{typography.label-sm}"
    rounded: "{rounded.pill}"
    height: 24px
---

# Estaciona.ai — Design System

## Overview

Estaciona.ai é uma plataforma de reserva de vagas de garagem focada em clareza operacional, confiança e rapidez de reserva (por hora ou por diária) com mapa interativo em tempo real (Leaflet + OpenStreetMap).

A fonte de verdade em código vive em [`src/styles/_variables.scss`](src/styles/_variables.scss) e [`src/styles/global.scss`](src/styles/global.scss), espelhando a coleção de variáveis do Figma (`node-id=17-36`). A interface usa **SCSS puro** (sem Tailwind) e suporta tema claro (`:root`) e escuro (`[data-theme='dark']`).

## Colors

### Paleta de Marca e Superfícies (Tema Claro — `:root`)

- **Marca Primária (`primary` / `--brand` / `$clr-blue-1000`):** `#1E5BB7`, com hover `#2266CF` (`--tx-hov`) e forte `#154895` (`--brand-str`).
- **Tonalidades suaves de marca:** `#CCE2FF` (`--b-soft`), `#C0DCFF` (`--b-act`), `#D3E2F8` (`--b-sub`) e tint translúcido `rgba(146, 194, 255, 0.15)` (`--tint`).
- **Superfícies neutras:** página `#FAFAFA` (`--bg`), sutil `#F4F4F4` (`--bg-sub`), card `#FFFFFF` (`--card`), elevado `#F8F8F8` (`--elev`), input `#F6F6F6` (`--inp`), mudo `#E6E6E6` (`--muted`).
- **Texto:** forte `#121212` (`--tx-str`), primário `#272727` (`--tx`), secundário `#3C3C3C` (`--tx-sec`), corpo `#676767` (`--tx-body`), mudo `#7C7C7C` (`--tx-mut`), placeholder `#919191` (`--tx-ph`).
- **Status semânticos:**
  - Sucesso: `#26DA97` / `#34CCA4` sobre `#D3F8EA` (`--ok`, `--ok-str`, `--ok-bg`).
  - Alerta: `#F59E0B` sobre `#FDECCE` (`--warn`, `--warn-bg`).
  - Erro/Perigo: `#D53B55` sobre `#F6D5DB` (`--err`, `--err-bg`).

### Tema Escuro (`[data-theme='dark']`)

- **Superfícies:** página `#111827`, sutil `#1B2533`, card `#1F2937`, elevado `#273449`, input `#182332`.
- **Marca:** primária `#2563EB`, forte `#1D4ED8`, texto de marca `#93C5FD`, destaque `#60A5FA`.
- **Texto:** forte `#F8FAFC`, primário `#E5E7EB`, corpo `#CBD5E1`, mudo `#9CA3AF`.
- **Ícones monocromáticos:** `global.scss` aplica `filter: brightness(0) invert(1)` em ícones de `assets/icons/`, preservando ícones coloridos (Google, Pix, estrela amarela, carteira, cartão).

## Typography

- **Primária e Títulos (`$font-primary`, `$font-heading`):** `Space Grotesk`, sans-serif (pesos `400`, `500`, `700`).
- **Corpo e Texto Secundário (`$font-secondary`, `$font-body`):** `Inter`, sans-serif.
- **Links (`$font-link`):** `Roboto`, sans-serif.
- **Logotipo (`$font-logo`):** `Fugaz One`, cursive.

## Layout

- **Breakpoints (`_variables.scss`):**
  - Mobile: `$bp-mobile: 768px` (navegação inferior via `bottom-nav`, ações empilhadas em `<= 640px`).
  - Tablet: `$bp-tablet: 1024px`.
  - Desktop: `> 1024px` (sidebar + header + conteúdo principal).
- **Modais e Diálogos (`dialog[open]`):** centralizados com `max-width: calc(100vw - 32px)`, `max-height: calc(100dvh - 32px)` e rolagem interna própria (`overflow: auto`). O modal de confirmação de reserva (`booking-confirmation-modal`) mantém rolagem própria limitada a `100vh`/`100dvh` e dias do calendário centralizados sob os cabeçalhos da semana.
- **Mapa:** Leaflet + tiles OpenStreetMap com filtro escuro em CSS (`.leaflet-tile-pane`).

## Elevation & Depth

- Separação visual guiada principalmente por camadas tonais (`--bg` → `--card` → `--elev`) e bordas semânticas de `1px` (`--bd-sub`, `--bd-neu`, `--bd-b-lt`, `--bd-b-acc`).
- Backdrop de diálogos utiliza `rgba(18, 18, 18, 0.45)` com `backdrop-filter: blur(2px)`.
- Estados de foco visíveis via `:focus-visible { outline: 2px solid var(--border-brand-accent); outline-offset: 2px; }`.

## Shapes

- **Inputs, selects e botões secundários compactos:** `8px` (`rounded.sm`).
- **Botões padrão e botão voltar (`back-button` 40x40):** `10px` (`rounded.md`).
- **Cards e modais:** `12px`–`16px` (`rounded.lg`).
- **Badges de tipo/status de veículo e chips:** `20px` (`rounded.pill`).

## Components

Arquitetura **Atomic Design** em `src/app/components/`:

- **Atoms (`atoms/`):** `avatar`, `button`, `chip`, `icon`, `image`, `input`, `logo`, `price`, `selection-control`.
- **Molecules (`molecules/`):** `booking-card`, `filter-tabs`, `garage-card`, `payment-garage-card`.
- **Organisms (`organisms/`):** `booking-confirmation-modal`, `bottom-nav`, `chat-conversation-list`, `chat-message-thread`, `cookie-consent`, `footer`, `garage-details`, `garage-map`, `header`, `payment-checkout`, `pix-payment-card`, `profile-overview`, `profile-tabs-content`, `sidebar`.

## Do's and Don'ts

- **Do** consumir sempre os tokens semânticos de `src/styles/_variables.scss` e `src/styles/global.scss` (`$surface-card` / `var(--card)`, `$text-primary` / `var(--tx)`, `$border-brand-light` / `var(--bd-b-lt)`).
- **Do** testar legibilidade tanto no tema claro quanto em `[data-theme='dark']`.
- **Do** escrever todos os textos, labels, placeholders e mensagens de erro em português (`pt-BR`).
- **Do** manter estilos de componentes enxutos (orçamento de `4kB` aviso / `12kB` erro em `angular.json`).
- **Don't** alterar layout ou paleta da marca sem solicitação explícita (o foco do repositório é lógica de aplicação).
- **Don't** introduzir Tailwind CSS, Material UI, PrimeNG ou bibliotecas React/NgRx.
- **Don't** substituir cores semânticas por valores hexadecimais avulsos que quebrem o modo escuro.
