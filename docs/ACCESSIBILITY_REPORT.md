# Relatório de acessibilidade (RNF-04) — Sprint 7

> **Relatório histórico de 2026-12-07.** As medições abaixo foram feitas na
> versão com Admin e banco e com as rotas `/contato` e `/central-tecnica`, que
> não existem mais. O site atual tem quatro rotas públicas (`/`, `/projetos`,
> `/seja-cliente`, `/politica-de-privacidade`) e detalhes de projeto; os
> resultados precisam ser remedidos antes de serem citados como estado atual.

**Data:** 2026-12-07 · **Rotas medidas então:** 6 públicas · **Classificação:**
verificação automatizada (axe-core 4.14, Lighthouse 13.7) + roteiro manual
automatizável executado localmente; o roteiro de leitor de tela (VoiceOver)
está registrado como passo manual pendente de execução com a equipe (ver
"Limitações").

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

`/contato` hoje é um redirect 301 para `/seja-cliente` e `/central-tecnica` foi
removida; essas duas linhas são históricas.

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
| Reflow 320 px | Viewport 320×640, 6 rotas da época | Overflow horizontal 0 em todas (após correção da política: ver achados) |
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

# Sprint 10 — Início com foto, cenas 2.5D e movimento (2026-12-09)

Páginas alteradas: `/` (hero com foto), `/projetos` (montagem no cabeçalho) e
`/seja-cliente` (cena da parceria), mais o hover, o foco e a transição de rota
em todas as páginas.

## Resultados automatizados

| Verificação | Resultado |
|---|---|
| axe-core (wcag2a, wcag2aa, wcag22aa), 1280 px | 0 violações em `/`, `/projetos`, `/seja-cliente`, `/central-tecnica` e `/politica-de-privacidade` |
| axe-core, 390 px | 0 violações `serious`/`critical` nas mesmas cinco rotas |
| Lighthouse Accessibility | 100 em `/`, `/projetos` e `/seja-cliente`, mobile e desktop (30 execuções) |
| Reflow a 320 px e demais larguras (320, 360, 768, 1280, 1920) | sem overflow horizontal nas cinco rotas |
| Zoom de 200% (640 px de largura) | sem overflow em `/`, `/projetos` e `/seja-cliente` |

## Contraste do texto do hero sobre a foto (RF-02, seção 8.3)

Medido no navegador: com o texto do hero oculto, a captura do retângulo de
cada texto é lida pixel a pixel e a **luminância mais alta** (o pior caso, a
área mais clara sob o texto) é comparada com a cor do texto (`hero-text`).
Teste `sprint-10.spec.ts`, exigência ≥ 4,5:1.

| Largura | Título (`h1`) | Texto de apoio |
|---|---|---|
| 360 px | 6,62:1 | 14,69:1 |
| 768 px | 10,88:1 | 15,74:1 |
| 1280 px | 8,91:1 | 10,60:1 |
| 1920 px | 7,47:1 | 8,01:1 |

Em 360 e 768 px o texto fica sobre o degradê inferior de `ink-900`; de 1024 px
em diante, sobre o degradê lateral esquerdo. Os botões têm fundo próprio
(`accent` com `on-accent`, e contorno de `hero-text` com texto `hero-text`).

## Roteiro manual executado (automatizado com Playwright)

- **Teclado:** na cena da parceria, Tab percorre as cinco etapas, Voltar,
  Repetir e "Ir para o formulário" (os controles desabilitados são pulados);
  Enter troca de etapa; as setas esquerda e direita trocam de etapa com o foco
  dentro da cena. Na montagem de `/projetos`, Enter nas etapas e Espaço em
  "Vista explodida" funcionam. O foco vai ao `<main>` ao fim da transição de
  rota, sem se perder durante ela.
- **Foco visível:** os botões em foco de teclado mostram o estado de destino do
  hover e o contorno de 2 px; o mouse não dispara esse estado.
- **Movimento reduzido (`prefers-reduced-motion: reduce`):** sem faixas na
  troca de rota, sem camadas no hover (a cor troca na hora), montagem e cena da
  parceria abrem completas e o stepper troca de etapa sem animação.
- **Toque:** tocar num botão não deixa preenchimento de hover.
- **Anúncios:** o painel da cena da parceria não é região viva; só uma troca
  feita pelo usuário (clique, setas) é anunciada, pela região de status
  escondida. O autoplay não anuncia nada.
- **Nome acessível:** a cópia rolante do rótulo é `aria-hidden`; cada botão
  aparece uma vez na árvore de acessibilidade.

## Pendência: leitor de tela (VoiceOver)

O roteiro com VoiceOver continua **não executado por uma pessoa**, como já
registrado na Sprint 7. Para esta sprint, conferir com VoiceOver: (1) o hero
não anuncia a foto (`alt=""`); (2) na cena da parceria, o painel da etapa e o
anúncio da região de status ao avançar; (3) a troca de rota deixa o foco no
conteúdo principal.

# Sprint 11 — revisão da Sprint 10 (2026-12-09)

Mudanças com efeito em acessibilidade: o menu mobile (a caixa do painel), o
WhatsApp flutuante (folga e hover), o modal de projeto (movimento, abas e "X"),
os controles das duas cenas (alvos, hover, cursor) e a nova cena da parceria.

## Resultados automatizados

| Verificação | Resultado |
|---|---|
| axe-core (wcag2a, wcag2aa, wcag22aa), 1280 e 390 px | 0 violações `serious`/`critical` nas cinco rotas (as mesmas verificações da Sprint 10, repetidas) |
| axe-core com o **menu mobile aberto**, 320×568, 360×780 e 768×1024 | 0 violações `serious`/`critical` |
| axe-core com o **modal de projeto aberto**, nas abas "Modelo 3D" e "Imagens" (região do diálogo) | 0 violações `serious`/`critical` |
| axe-core em `/seja-cliente` com a cena **resolvida** (etapa 4) e com o **problema** (etapa 1) | 0 violações `serious`/`critical` |
| Lighthouse Accessibility | 100 em `/`, `/projetos` e `/seja-cliente`, mobile e desktop (30 execuções) |
| Overflow horizontal | nenhum em 320, 360, 390, 768, 1024, 1280 e 1920 px nas cinco rotas |
| Alvos de toque nas cenas | ≥ 44×44 px em 320, 360 e 768 px (os botões de etapa da montagem tinham 40 px de largura e o link "Ir para o formulário" 26 px de altura) |
| Console | zero erro, aviso ou violação de CSP, no build de produção e no modo de desenvolvimento |

Nota sobre o axe com o modal aberto: na página inteira o axe aponta o contraste
do `lede` que fica **atrás** do fundo escuro do modal (o texto é recolorido pela
animação ligada à rolagem, que muda quando o corpo recebe `overflow: hidden`).
Esse texto está coberto por um fundo de 80% de `ink-900` e não é legível por
desenho; por isso a verificação do modal é feita na região do diálogo.

## Contraste do texto do hero sobre a foto (RF-02, seção 8.3), refeito

A folga do hero para o WhatsApp flutuante subiu o texto na primeira dobra do
mobile, sobre uma área mais clara da foto. Mesma medição da Sprint 10
(luminância mais alta sob cada texto), exigência ≥ 4,5:1:

| Largura | Título (`h1`) | Texto de apoio | Sprint 10 (título) |
|---|---|---|---|
| 360 px | 5,32:1 | 12,76:1 | 6,62:1 |
| 768 px | 7,24:1 | 15,41:1 | 10,88:1 |
| 1280 px | 8,91:1 | 10,60:1 | 8,91:1 |
| 1920 px | 7,47:1 | 8,01:1 | 7,47:1 |

Todas as larguras seguem acima de 4,5:1; o título é texto grande (limite de
3:1) e ainda assim passa de 4,5:1. A margem do mobile caiu; se o responsável
preferir mais folga, basta alongar o degradê inferior de `ink-900`.

## Cores novas de hover (RF-14, seção 8.3)

| Par | Contraste |
|---|---|
| Botão escuro em `.on-accent`: rótulo `fg` sobre `surface` | 17,93:1 |
| Mesmo botão: anel `ink-900` contra `accent` (o `surface` sozinho dá 2,02:1) | 9,02:1 |
| WhatsApp inline em fundo claro: rótulo `whatsapp` sobre `ink-900` | 9,17:1 |
| WhatsApp inline em `.on-dark`: rótulo `fg` sobre `hero-text` | 17,15:1 |
| Selos da cena: glifo branco sobre `danger` / `success` | 5,38:1 / 5,26:1 |

O estado do cliente na cena da parceria não depende da cor: o X e o check têm
formas diferentes, e o painel da etapa descreve a situação em texto.

## Roteiro manual executado (automatizado com Playwright)

- **Teclado:** na cena da parceria, o link "Ir para o formulário" (na coluna do
  texto) vem antes do stepper; Tab percorre as quatro etapas e "Repetir"
  ("Continuar" fica desabilitado no fim); Enter troca de etapa; as setas
  esquerda e direita trocam de etapa com o foco dentro da cena. No modal, Esc
  fecha e **devolve o foco ao card que abriu** (antes o foco ia para o
  `<main>`); as abas e o "X" são acessíveis por Tab, e o "X" mostra o estado do
  hover (sem o giro) no foco por teclado.
- **Foco no menu mobile:** o foco vai ao primeiro link ao abrir e Esc o devolve
  ao botão; o painel ocupa a tela inteira, sem rolagem interna em 320×568.
- **Movimento reduzido:** o modal só faz fade (≤ 120 ms), sem deslocamento,
  escala nem giro; a cena da parceria abre resolvida; o stepper troca de etapa
  sem animação.
- **Anúncios:** as trocas de etapa feitas pelo usuário são anunciadas pela região
  de status escondida ("Etapa 3 de 4: Uma conversa sobre o problema"); o
  autoplay não anuncia nada.
- **Cursor:** todo controle habilitado, nas cinco rotas e no modal aberto,
  mostra `pointer`; os desabilitados mostram `not-allowed` ou `progress`.

## Pendências

- **VoiceOver (leitor de tela):** continua **não executado por uma pessoa**,
  como na Sprint 7 e na Sprint 10. Conferir: (1) a cena da parceria anuncia só o
  painel ao trocar de etapa; (2) o modal anuncia o título ao abrir e devolve o
  foco ao fechar; (3) o menu mobile.
- **Revisão visual por pessoa** das cinco rotas em 360 e 1280 px, com o menu e o
  modal abertos.
- **Dispositivo real:** os alvos de toque, o `-webkit-tap-highlight-color`, a
  folga do WhatsApp flutuante com a barra de endereço e o menu mobile foram
  verificados em emulação; falta a confirmação num celular.

---

# Sprint 12 — revisão da S11 (hover sem resíduo, perda do WebGL, modal no celular)

Medido em 2026-12-10 no build de produção local, Playwright 1.65 (Chromium e WebKit 27.2).

## Resultados automatizados

| Verificação | Resultado |
|---|---|
| axe-core (wcag2a, wcag2aa, wcag22aa), 1280 e 390 px, cinco rotas | 0 violações `serious`/`critical` (as mesmas verificações, repetidas) |
| axe-core com o **modal aberto a partir de "Início"**, iPhone 13 (WebKit) e Pixel 7 (Chromium) | 0 violações `serious`/`critical` |
| axe-core com o **aviso de perda do contexto WebGL** ("Não foi possível exibir o modelo 3D neste aparelho."), nos dois projetos móveis | 0 violações `serious`/`critical` |
| Lighthouse Accessibility, `/` e `/projetos`, mobile e desktop (20 execuções) | 100 |

**Achado e correção.** O axe novo, com o modal aberto na aba "Modelo 3D", apontou
`aria-prohibited-attr` (`serious`) em `.project-modal__viewer`: o contêiner do
viewer tinha `aria-label` numa `div` sem papel. A violação já existia desde a S4;
as verificações anteriores abriam o modal só na região da aba "Imagens". Corrigido
com `role="group"` (um teste Vitest guarda o nome acessível).

O aviso de perda do contexto WebGL é um `role="status"` (anunciado de forma
educada) e fica onde ficariam as abas; nenhum `<canvas>` vazio sobra no modal.

## Roteiro executado (Playwright, projetos móveis com toque)

- "Início" rolado até "Projetos desenvolvidos" → toque no primeiro projeto: em
  0,65 a 0,95 s (medido na página, do clique até o diálogo com opacidade 1 e as
  faixas em `idle`) a URL é `/projetos/{slug}`, o título, as abas e o "X" estão
  dentro da viewport e o `<main>` não tem opacidade 0. Fechar com o "X" mostra a
  grade (o foco vai ao primeiro card, o que a traz para a tela) sem recarregar a
  página.
- Com o modal aberto, nenhum card monta viewer nem baixa GLB; ao fechar, os
  previews voltam a carregar.
- `WEBGL_lose_context` no viewer do modal: o aviso e as imagens (ou a capa)
  aparecem em ≤ 500 ms; no card, ele volta à capa.

## Hover sem resíduo (RF-14)

Varredura de caixas e pixels em 1440×900, todos os botões das quatro rotas, também
sobre `.on-dark` e `.on-accent` (`e2e/sprint-12.spec.ts`): com o hover concluído, o
texto antigo está todo fora da janela (a faixa de 2,1 a 2,4 px do CSS antigo
sumiu), todo pixel do interior é a cor do preenchimento e cada pixel da borda é uma
mistura do preenchimento com a cor logo fora (pior desvio 2,0 de 255, limite 4;
sem o `data-filled` o mesmo teste mede 8,9). Os contrastes de hover não mudaram.

## Pendências

- **Aparelho real (iPhone com Safari e Android com Chrome): NÃO executado.** O
  fluxo "Início" → projeto → fechar três vezes com projetos diferentes, nos dois
  aparelhos, e a reprodução do "degradê" relatado pelo responsável precisam de
  uma pessoa com os aparelhos. Em emulação (WebKit, Pixel 7, 390×844) o defeito
  não reproduziu, então a causa (H1 memória/WebGL, H2 transição de rota, H3
  Safari iOS) **não está confirmada**. Preencher aqui: aparelho, versão do
  sistema, três execuções, captura e console.
- **Revisão visual por pessoa** dos botões com hover (WhatsApp flutuante e inline,
  primário, contorno, escuro) em 1440 px e da etapa "Cotas" da montagem.
- **VoiceOver:** continua não executado por uma pessoa.

# Sprint 13 — alinhamento de UF e Cidade em `/seja-cliente`

Medido em 2026-12-10 no build de produção local (alterações ainda não
commitadas sobre o HEAD `3659be7`), Playwright 1.65 (Chromium e WebKit).

## Resultados automatizados

| Verificação | Resultado |
|---|---|
| axe-core (wcag2a, wcag2aa, wcag22aa), 1280 e 390 px, cinco rotas | 0 violações `serious`/`critical` |
| axe-core em `/seja-cliente` **com as mensagens de erro de UF e Cidade visíveis** (`accessibility.spec.ts`) | 0 violações `serious`/`critical` |
| axe-core em `/seja-cliente` **com a lista de cidades aberta** (UF = MG, filtro "Con") | 0 violações `serious`/`critical` |
| `lead-form-layout.spec.ts`: topo e altura de `#lead-state` e `#lead-city` (≤ 0,5 px) em 1440×900, 768×1024 e 640×900, com UF vazia, UF escolhida, lista de cidades em 503 e os três casos de erro | 24 testes verdes em `desktop` (Chromium), `desktop-webkit`, "iPhone 13" e "Pixel 7" (antes da correção, os 24 falhavam) |
| Altura de todo `<input>` de texto e todo `<select>` do formulário | iguais (≤ 0,5 px) e ≥ 48 px nos quatro projetos |
| Lighthouse Accessibility, `/seja-cliente`, mobile e desktop (10 execuções) | 100 |

## Causa e correção

Cada `.field` é um grid. A Cidade tem uma linha a mais (a ajuda
`#lead-city-hint`); na linha de duas colunas os dois `.field` ficam com a mesma
altura e o grid da UF, com uma linha a menos, esticava as trilhas, o que
empurrava o rótulo e o `<select>`. Correções em
`frontend/src/styles/components/forms.css`:

- `.form .field { align-content: start }`: as trilhas não esticam;
- `<input>` de texto e `<select>` com `height: 3rem` (48 px), `padding-block:
  0.6875rem` e `line-height: 1.5rem`. Antes o `<input>` tinha 50 px (linha de
  24 px, `padding` de 24 px e borda de 2 px) e o `<select>`, 48 px.

O `<select>` nativo do WebKit aceitou a altura explícita, então não foi preciso
`appearance: none` nem seta própria (e, por isso, nada novo a conferir em
`forced-colors`). O fonte continua em 16 px e a altura nunca fica abaixo de 48 px.

## Antes e depois (UF | Cidade)

Capturas do bloco `.form__row--location` com a UF = MG (ajuda da Cidade visível),
Chromium, em `docs/screenshots/sprint-13/`:

| Largura | Antes | Depois |
|---|---|---|
| 1440 px | `uf-cidade-antes-1440.png` | `uf-cidade-depois-1440.png` |
| 390 px | `uf-cidade-antes-390.png` | `uf-cidade-depois-390.png` |

## Pendências

- **Revisão visual por pessoa** da linha "UF | Cidade" nas capturas acima e no
  navegador, em 1440 px e 390 px: **NÃO executada**; o alinhamento só foi medido
  por teste automatizado.
- As pendências da S12 (aparelho real, revisão visual dos botões, VoiceOver)
  continuam abertas.
