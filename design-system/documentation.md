# OJO Studio · Design System (v03)

Página visual privada de inspeção e validação de grid: **`/design-system`** (`design-system/index.html`, oculta de menus e buscadores, com Master Grid 80u no atalho **`F9`**).

## Índice de Referência Rápida (`#XXXXX`)

### 10 · Grid & Espaçamento (`tokens.css` / `tokens.js`)
- **`#10101`** — `--u` (`100vw / 80` no desktop; margem lateral `--ds-page-margin-x: 4u`)
- **`#10102`** — `--ds-content-max-w` (`72u` desktop / `90vw` tablet / `calc(100vw - 40px)` mobile)
- **`#10103`** — `--ds-space-2xs .. 2xl` (`0.25u`, `0.5u`, `1u`, `2u`, `3u`, `4u`, `6u`)
- **`#10104`** — `--ds-radius-*` (`sm: 6px`, `md: 10px`, `pill: 999px`)

### 20 · Cores (`tokens.css`)
- **`#20101`** — `--ds-palette-obsidian` (`#090a0d`)
- **`#20102`** — `--ds-palette-charcoal` (`#12141a`)
- **`#20103`** — `--ds-palette-slate-dark` (`#1a1d26`)
- **`#20104`** — `--ds-palette-taupe` (`#cbc4ba`)
- **`#20105`** — `--ds-palette-taupe-light` (`#dcd6cd`)
- **`#20106`** — `--ds-palette-ivory` (`#f3f0ea`)
- **`#20107`** — `--ds-palette-amber` (`#e5a970`)
- **`#20108`** — `--ds-palette-amber-deep` (`#9a5220`)
- **`#20109`** — `--ds-palette-cyan` (`#38bdf8`)
- **`#20110`** — `--ds-palette-crimson` (`#fb7185`)
- **`#20111`** — `--ds-border-subtle / default / strong`
- **`#20112`** — `--ds-text-primary / secondary / muted`

### 30 · Tipografia (`components.css` / `ui.css` / `portfolio.css`)
- **`#30101`** — `.ds-eyebrow` (*Azo Mono*, `8.5px..10px`, tracking `0.20em`, linha `2u`)
- **`#30102`** — `.ds-display-hero` (*Gloock*, `clamp(34px, 2.85u, 68px)`)
- **`#30103`** — `.ds-display-xl` (*Gloock*, `clamp(28px, 2.15u, 52px)`)
- **`#30104`** — `.ds-heading-md` (*Gloock*, `clamp(18px, 1.15u, 24px)`)
- **`#30105`** — `.ds-body-editorial` (*System Sans*, `clamp(15px, 0.88u, 18px)`)
- **`#30106`** — `.ds-body-mono` (*Azo Mono*, `clamp(9.5px, 0.54u, 11px)`)
- **`#30107`** — `.ojo-title` & `.ojo-body` (HUD `/experience`, coluna `4u..20u`)
- **`#30108`** — `.pview-wheel-title` (Roleta e capa `/work`, *Gloock* `clamp(28px, 3.35u, 66px)`)

### 40 · Botões & CTAs
- **`#40101`** — `.ds-btn-circle` (`md`, círculo `clamp(36px, 2u, 46px)` + seta arpão)
- **`#40102`** — `.ds-btn-circle--sm` (círculo `28px` + seta arpão)
- **`#40103`** — `.ds-btn-pill` (altura mínima `34px`, radius `999px`)
- **`#40104`** — `.ojo-circle-cta` (botão circular `2u × 2u` do `/experience`)
- **`#40105`** — `.ojo-pill-btn` & `.ojo-circle-cta--case` (ações secundárias e card `/experience`)
- **`#40106`** — `.pview-rect-cta` & `.pview-back-btn` (botões exclusivos do `/work`)

### 50 · Menus & Controles
- **`#50101`** — `.ojo-global-topbar` (barra superior global + controle de áudio/volume)
- **`#50102`** — `.ojo-gnav__dropdown` (menu suspenso das 4 frentes de Serviços)
- **`#50103`** — `.ds-lang-switch` (seletor `PT / EN`)
- **`#50104`** — `.ojo-scrollbar` (navegador curvo lateral em `78u`)

### 60 · Formulários
- **`#60101`** — `.ds-form` / `.ds-field` / `.ds-input` / `.ds-textarea`

### 70 · Cards & Overlays
- **`#70101`** — `.inst-cap-card` (cards de prêmios, frentes e entregas)
- **`#70102`** — `.ojo-case-card` (card inferior esquerdo `5u × 8u` + `14u` no `/experience`)
- **`#70103`** — `.ojo-scroll-guide` (pílula guia de navegação da Cena 01)
- **`#70104`** — `.ds-loader` (tela de carregamento e recuperação de WebGL)
- **`#70105`** — `.inst-client-cell` (célula de logo de cliente `8.6u`)
- **`#70106`** — `.ojo-ft-session-badge` (card de assinatura de sessão no rodapé)

### 80 · Rodapé
- **`#80101`** — `.ojo-site-footer` (rodapé unificado de 4 colunas + CTA superior + topo)