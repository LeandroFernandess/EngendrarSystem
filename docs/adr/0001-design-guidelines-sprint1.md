# ADR-0001 — Orientações de design aplicadas na Sprint 1

**Data:** 2026-12-07 · **Status:** Aceito
**Escopo:** fundação do front-end e layout global (RF-01, RF-07, RNF-02, RNF-04)
**Fontes:** skills `lf-design` (módulo `ENGENHARIA-DESIGN-DESEMPENHO.md` v1.3.0 do
LF Engineering Framework) e `web-design-guidelines` (Web Interface Guidelines,
Vercel Labs, snapshot `d246b026`).

## Decisões aplicadas

### Identidade visual e tokens (RNF-02)

1. **Tokens aprovados preservados.** A paleta e os tokens da seção 8.2 do PRD
   (derivados de `PortfólioEngendrar/assets/css/theme.css`) são a única fonte
   de cor do front-end, em `frontend/src/styles/tokens.css` via `@theme`
   (D-11). Nenhuma cor nova foi criada; nenhuma paleta concorrente.
2. **Varredura automática de cores literais** (RNF-02): teste Vitest
   (`src/tests/tokens.test.ts`) percorre `src/` e falha se encontrar literal
   `#hex` ou `rgb(` fora de `tokens.css`.
3. **Contraste permitido conforme seção 8.3:** `muted` não é usado para texto
   normal; texto sobre `accent` usa `on-accent`; contorno de foco global de
   2 px `fg` com offset 2 px em `:focus-visible` (≥ 7,25:1).

### Responsividade e layout (RNF-01)

4. **Mobile-first**, breakpoints do Tailwind + `3xl` (1920 px); larguras de
   validação 320/360/768/1280/1920 px via Playwright.
5. **Sem larguras fixas que quebrem em telas estreitas**; container máximo
   1220 px; grade e `flex`/`grid` nativos em vez de medição por JS.
6. **Cabeçalho fixo não encobre foco nem conteúdo:** `<main>` compensa a
   altura do header (`pt-[var(--spacing-header)]`); foco programático em
   `<main>` sem contorno visual (o contorno visível fica no skip link).
7. **Navegação disclosure no mobile** (`MobileNav` < 1024 px) com semântica
   nativa: `button` + `aria-expanded`/`aria-controls`, foco preso ao painel,
   Esc fecha devolvendo o foco; sem papéis ARIA de menu em navegação comum.

### Acessibilidade (RNF-04)

8. **HTML semântico antes de ARIA:** `header`, `nav` (com `aria-label`
   distinto por instância), `main`, `footer`, listas para navegação,
   `Link`/`NavLink` (não `div` clicável).
9. **Skip link "Pular para o conteúdo"** como primeiro elemento focável,
   visível ao receber foco, direcionando a `#conteudo`.
10. **`aria-current="page"`** no item de navegação atual (nativo de
    `NavLink`).
11. **Estado de hover e foco visível** em todos os controles; alvos de toque
    ≥ 44 px (CTA e itens de menu com `min-h-12`, WhatsApp flutuante ≥ 56 px
    na Sprint 5).
12. **Ícones decorativos** com `aria-hidden="true"`; link de LinkedIn com
    `aria-label`, `target="_blank"` e `rel="noopener noreferrer"`.
13. **Movimento reduzido** (`prefers-reduced-motion: reduce`) desliga
    transições/animacções em CSS global; a home sem animação de entrada até a
    Sprint 2 implementar o momento único.

### Conteúdo e copy

14. **Rótulos de CTA dizem o que acontece** ("Solicitar orçamento", "Quero
    ser cliente", "Voltar para a página inicial").
15. **`text-wrap: balance` em headings** para evitar linhas órfãs.
16. **Nomes de marca/identificadores** com `translate="no"` (CNPJ, slug).

### Performance (RNF-03, registrada para as próximas sprints)

17. **Pilha de fontes do sistema** (0 KiB de fonte, DP-09); nenhuma fonte
    externa carregada.
18. **Imagens futuras** (hero, S2): variantes por `media`/`srcset`, largura e
    altura explícitas, `fetchpriority="high"` no hero, lazy abaixo da dobra.
19. **JS divisível por rota**; Three.js/GLB só por intenção (S4, D-04).

## Classificação de evidências

- Tokens, contraste e textos: `Observed` (PRD seção 8 e portfólio aprovados).
- Aplicação das regras do guia: `Derived` das fontes acima, verificadas por
  testes automatizados (Vitest, Playwright) — emulação; **não** comprova
  dispositivo real.
- Lighthouse/axe e revisão manual (VoiceOver, zoom, reflow): `Unverified`
  nesta sprint, programados para S7.

## Efeitos colaterais

- Nenhuma exceção de contraste ou orçamento foi necessária.
- S2 deve registrar a copy final e o momento único de animação no PRD/design
  do projeto; o fallback de `prefers-reduced-motion` já está no CSS base.
