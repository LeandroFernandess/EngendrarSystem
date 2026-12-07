# Relatório de acessibilidade (RNF-04) — Sprint 7

**Data:** 2026-12-07 · **Rota:** todas as 6 rotas públicas · **Classificação:** verificação
automatizada (axe-core 4.14, Lighthouse 13.7) + roteiro manual automatizável executado
localmente; o roteiro de leitor de tela (VoiceOver) está registrado como passo manual
pendente de execução com a equipe (ver "Limitações").

## Resultados automatizados

### axe-core (`@axe-core/playwright`, tags wcag2a/wcag2aa/wcag22aa)

| Rota | Desktop 1280 px | Mobile 390 px |
|---|---|---|
| `/` | 0 violações serious/critical | 0 |
| `/projetos` | 0 | 0 |
| `/contato` | 0 | 0 |
| `/seja-cliente` | 0 | 0 |
| `/central-tecnica` | 0 | 0 |
| `/politica-de-privacidade` | 0 | 0 |

Comando: `npx playwright test e2e/accessibility.spec.ts` (12 testes; saída `AXE …`).

### Lighthouse Accessibility = 100

Confirmado nas medianas de RNF-03 desta sprint (relatório de performance):
100 em todas as rotas e perfis.

## Roteiro manual (executado localmente)

| Passo | Como foi executado | Resultado |
|---|---|---|
| Teclado: skip link primeiro | Tab em `/contato` (Playwright) | Foco no "Pular para o conteúdo"; segundo Tab vai ao cabeçalho |
| Teclado: formulário navegável | Tab × 8 após o skip link | Ordem: marca → nav → CTA → campos do formulário; sem armadilhas de foco |
| Zoom 200% | CDP `Emulation.setPageScaleFactor=2`, 4 rotas | Overflow horizontal 0 em `/`, `/projetos`, `/contato`, `/seja-cliente` |
| Reflow 320 px | Viewport 320×640, 6 rotas (`scripts/manual-a11y.cjs`) | Overflow horizontal 0 em todas (após correção da política: ver achados) |
| Contraste | Lighthouse (audit `color-contrast`) | 0 falhas (a11y 100) |
| `prefers-reduced-motion` | E2E Sprint 1 + componentes (`viewer` desliga animação ao trocar) | Respeitado |
| `alt` em imagens | axe + testes das páginas | Todas com `alt` (capas com texto do Admin) |

### Achados e correções desta sprint

| # | Severidade | Campo/Rota | Caso | Correção aplicada |
|---|---|---|---|---|
| 1 | Broken (reflow) | `/politica-de-privacidade` | Tabela do Markdown sem quebra: overflow de 144 px a 320 px | `overflow-wrap: anywhere` no conteúdo + `display: block; overflow-x: auto` na tabela (`app.css`) |

Pior caso (break-ui) também usado nos formulários: valores nos limites exatos
(120/150/500/2000 chars), acentos, apóstrofo, hífen, emoji (`🔧⚙️🛠️`) e
e-mail de 159 chars com labels RFC-válidos — sem quebras de layout
(overflow 0 a 320 px), erros por campo com `aria-describedby` e foco no
primeiro inválido. Caractere de controle (`\x00`) é rejeitado no cliente
com a mensagem esperada.

## Roteiro manual de leitor de tela (pendente — passo manual)

O PRD registra o roteiro para VoiceOver (macOS); **ainda não executado com
leitor de tela por um humano**. Roteiro a seguir quando executado:

1. `Cmd+F5` (VoiceOver ativo), abrir `/`;
2. navegar com `VO+→` do skip link até o rodapé — conferir nomes
   acessíveis ("Conversar pelo WhatsApp", "Abrir detalhes do projeto …");
3. em `/contato`, preencher com VO — conferir anúncio dos erros
   (`role="alert"`) e do contador (`aria-live="polite"`);
4. em `/projetos`, abrir o modal — conferir `dialog`, nome e `Esc`;
5. registrar divergências nesta tabela.

## Limitações

- O roteiro de VoiceOver não foi executado nesta sprint (requer sessão
  manual com leitor de tela); fica como pendência da S8/homologação.
- Nenhum resultado automatizado substitui a avaliação cognitiva/manual
  (usabilidade do foco, clareza dos textos de erro) — revisada na S9.
