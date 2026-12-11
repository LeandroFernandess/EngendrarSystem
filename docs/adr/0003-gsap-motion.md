# ADR-0003 — Movimento interativo com GSAP: hover, transição de rota e cenas 2.5D

**Data:** 2026-12-09 · **Status:** Aceito (licença do GSAP aguarda a aceitação do
responsável — DP-19) · **Revisado na Sprint 11** (D-19: modal de projeto;
hover por superfície; controles redondos; cena da parceria em 4 etapas)
**Escopo:** Sprint 10 e Sprint 11, RF-04 (modal), RF-14 (hover e transição de
rota), RF-03 e RF-15 (cenas 2.5D), RNF-03 (INP e orçamento de JS), RNF-04
(movimento reduzido)
**Fontes:** PRD seção 0.1, D-16; documentação do GSAP e do `@gsap/react`
(Context7, 2026-12-09); skills `animate`, `choreograph`, `animation-performance`,
`emil-design-eng`, `lf-web-performance` e `web-design-guidelines`

## Contexto

O responsável pediu animações mais dinâmicas nos botões e nas transições entre
as seções, "com GSAP", mantendo a paleta e trocando o simples escurecimento do
hover por uma transposição de cor. Pediu também a cena 2.5D da parceria em
"Seja um cliente".

## Decisão

1. **GSAP 3.15.1 e `@gsap/react` 2.1.2**, versões exatas no `package.json`, só o
   núcleo e o plugin `CustomEase` (para usar a curva dos tokens). Sem
   ScrollTrigger: o texto ligado à rolagem continua em CSS scroll-driven.
   Tamanho gzip: `gsap` 27,8 KiB + `CustomEase` 3,6 KiB + `@gsap/react` 1,0 KiB
   (≈ 32,4 KiB, abaixo do limite de 35 KiB do RNF-03).
2. **Tokens como fonte única.** Durações (`--duration-*`, em `@theme static`) e
   curvas (`--ease-*`) são lidas por `lib/gsapMotion.ts`; as cores nunca passam
   pelo TypeScript. A curva `cubic-bezier` do token vira um `CustomEase`, então
   o GSAP usa exatamente a mesma curva do CSS.
3. **Hover por camadas** (`ButtonFace` + `hooks/useHoverMotion`). Um único par de
   listeners delegados no `document` atende `.btn-primary`, `.btn-outline`,
   `.btn-dark`, `.btn-whatsapp` e os links do cabeçalho. A cor de destino entra
   por uma camada de preenchimento (`scaleX`/`scaleY` com a origem na borda de
   entrada) e o rótulo "rola" (`yPercent`), tudo em `transform`. Texto e fundo
   não são animados, então não há repintura a cada quadro. A cópia do rótulo é
   `aria-hidden`: o nome acessível aparece uma vez.
4. **Registro condicional.** `gsap.matchMedia` só ativa os efeitos com
   `(hover: hover) and (pointer: fine)` e `prefers-reduced-motion:
   no-preference`, e reage à mudança de qualquer um sem recarregar. Ativo, o
   efeito marca `<html data-fx>`; sem ele, o CSS troca as cores na hora (sem JS,
   toque ou movimento reduzido).
5. **Transição de rota** (`hooks/useRouteTransition`). Ao mudar o primeiro
   segmento da URL, a página antiga fica na tela enquanto duas faixas (`accent`,
   depois `ink-900`) a cobrem; com ela coberta, a rota nova é renderizada, a
   rolagem vai ao topo e o foco ao `<main>`; as faixas saem pelo lado oposto. As
   faixas ficam numa tira `sticky` de altura zero dentro de `.site-body`, com
   `overflow: clip`: acompanham a janela e não passam sobre cabeçalho nem
   rodapé. Não há transição no primeiro carregamento, no redirecionamento de
   âncora legada, no modal de projeto (mesmo primeiro segmento) nem com
   movimento reduzido. Uma navegação durante a transição não entra em fila: as
   faixas terminam de cobrir e a página mostrada é o último destino.
6. **Cenas 2.5D** (`components/scenes`). A montagem (RF-03) mantém suas
   transições CSS; a parceria (RF-15) usa uma `timeline` do GSAP por etapa, que
   parte do estado final da etapa anterior (um salto nunca empilha animações).
   O autoplay roda uma vez, quando metade da cena entra na tela, espera enquanto
   o cursor ou o foco estiver dentro e é cancelado por qualquer controle. O
   estado vive num módulo sem refs do React (`partnershipPlayer.ts`).

## Revisão da Sprint 11

O responsável usou o front-end entregue e pediu correções (PRD 0.2). O que mudou
neste ADR:

1. **O modal de projeto também é GSAP (D-19).** A abertura, o fechamento, a
   troca de aba e o "X" saíram da WAAPI (`lib/motion.ts`, removido) e do CSS
   (`@starting-style`).
   - **Uma árvore só.** O modal de "carregando" e o carregado são o mesmo
     elemento: ele não é montado de novo quando o detalhe chega, então a entrada
     toca uma vez.
   - **A saída vale para qualquer forma de fechar.** O "X", o fundo, Esc e o botão
     voltar mudam a rota; a página mantém o modal montado (`closing`) até a saída
     terminar (`onExited`). O foco volta ao card de origem (o `<main>` deixa de
     tomar o foco quando só o modal muda, pois a página é a mesma).
   - **Abas.** O indicador desliza por `transform` (as duas abas têm a mesma
     largura). O painel sai pelo lado da aba antiga e o novo entra pelo lado da
     escolhida (16 px e opacidade, metade da duração da aba cada). Escolher outra
     aba no meio mata a animação em curso e parte do estado atual.
   - **O viewer 3D nasce depois da entrada.** Um `ready` só vira verdadeiro
     quando o card (ou o painel) termina de entrar, então a criação da cena de
     WebGL nunca disputa quadros com a animação. Ao começar a saída o viewer é
     pausado.
   - **Movimento reduzido:** só opacidade, em 120 ms; sem deslocamento, escala
     nem giro.
2. **Hover por superfície.** A cor de destino nunca é a cor da superfície onde o
   botão está. A chamada final da home é `.on-accent`; ali o botão escuro vai
   para `surface` com um anel `ink-900` (camada `::after` acima do preenchimento).
   O WhatsApp inline passou de verde → verde-forte (imperceptível) para
   `ink-900` com rótulo verde (9,17:1) em fundo claro e `hero-text` com rótulo
   `fg` em `.on-dark`. Um E2E percorre os botões de todas as rotas e falha se
   o preenchimento for igual ao fundo do botão ou do contêiner.
3. **O ícone rola com o rótulo.** `ButtonFace` passou a pôr o ícone dentro do
   texto e da cópia, senão ele ficaria escuro sobre o preenchimento escuro.
4. **WhatsApp flutuante no mesmo sistema.** É um `ButtonFace` num círculo com
   `overflow: hidden`: o preenchimento direcional é recortado pelo círculo.
5. **Controles redondos (`DotFace`, `.dot-btn`).** O hover enche um círculo do
   centro (de `scale(0.6)` com opacidade, nunca do nada) e o número ou o "x"
   troca de cor por uma cópia em camada; o "x" do modal também gira 90° (só com
   ponteiro; o foco do teclado mostra o estado sem o giro). A etapa atual do
   stepper não tem hover.
6. **`gsap.ticker.lagSmoothing(0)`.** O padrão do GSAP (500 ms, 33 ms) desacelera
   uma animação depois de um quadro longo. Com o viewer 3D rodando em renderização
   por software, o fechamento do modal levava segundos em vez de 200 ms. Sem a
   suavização, uma animação curta termina no tempo certo mesmo depois de um quadro
   longo (ela pula, não se arrasta).
7. **Cursor.** O reset do Tailwind 4 põe `cursor: default` nos botões; uma regra
   global em `styles/base/base.css` dá `pointer` aos controles habilitados e
   `not-allowed` aos desabilitados.

### Orientações das skills da Sprint 11

- **`animate`:** o modal é "ocasional" (entrada 320 ms, saída 200 ms,
  `--ease-out`, nunca `ease-in`); o card parte de `scale(0.96)` com opacidade, nunca
  de zero; origem no centro (modal não é ancorado); `transition` só em
  propriedades nomeadas; hover só com ponteiro preciso.
- **`choreograph`:** uma entrada por contêiner (o conteúdo do card não faz
  cascata); saída mais curta que a entrada; a troca de aba é uma sequência
  (sai, depois entra), interrompível; o viewer pesado espera a entrada.
- **`animation-performance`:** só `transform` e `opacity`; o `backdrop-filter` do
  cabeçalho foi para um pseudo-elemento (um ancestral com `backdrop-filter` vira o
  bloco de contenção de um filho `position: fixed` e cortava o menu mobile).
- **`emil-design-eng`:** pressão `scale(0.97)` (0,92 no "X"); o "X" gira, mas só
  quando é o mouse.
- **`mobile-native`:** `-webkit-tap-highlight-color: transparent` e
  `touch-action: manipulation` nos controles; hover só com `(hover: hover) and
  (pointer: fine)`; o dock do WhatsApp usa `env(safe-area-inset-bottom)`; a
  verificação em hardware real segue pendente (o que se mede aqui é emulação).
- **`web-design-guidelines`:** alvos ≥ 44 px (os botões de etapa tinham 40 px de
  largura); nome acessível único nos botões de rótulo rolante e no ícone
  flutuante; `aria-live` só para ações do usuário; sem `transition: all`.

## Revisão da Sprint 12

O responsável usou a S11 e pediu mais correções (PRD 0.3). O que mudou neste ADR:

1. **Regra do resíduo: com o hover concluído, nada do estado de repouso fica à
   vista.** A janela de recorte do rótulo (`.btn-label`, `overflow: hidden`)
   tinha `padding-block: 0.15em`, mas o texto saía só `yPercent: -100` da
   própria altura e parava com a borda inferior 0,15 em **dentro** da janela:
   sobrava uma faixa do rótulo antigo na cor antiga (2,4 px num botão de 16 px;
   mais visível no WhatsApp, em que o ícone ocupa a altura toda). O
   espaçamento passou a ser `padding-block` do `.btn-label__text`: a janela e o
   texto têm a mesma altura, e `-100%` o tira por inteiro. A cópia ocupa a
   mesma janela (`inset: 0`, sem espaçamento próprio) e entra de uma caixa
   abaixo. Vale para todo `ButtonFace`; o fallback sem JavaScript e o
   movimento reduzido não mudam.
2. **Borda do preenchimento.** A medição por pixel (diferença entre o botão
   com o fundo de repouso e sem ele) achou um fio nos cantos arredondados: o
   fundo do botão e o preenchimento são recortados pela mesma curva, cada um
   com antialiasing, e a cor de repouso aparece por baixo (até 25 a 59 níveis
   de canal, em dezenas de pixels por botão). A escolha: ao fim do
   preenchimento o hook põe `data-filled` no botão, e o CSS pinta o fundo do
   botão e o anel `inset` (contorno e escuro) com `--btn-fill`. Duas camadas da
   mesma cor no canto não deixam resíduo. O atributo sai no começo da saída.
   `inset: -1px` na camada foi descartado: o recorte do `overflow: hidden` e do
   `border-radius` continua sendo o mesmo. O anel `::after` do botão escuro
   sobre `.on-accent` é proposital e fica.
3. **A varredura que garante isso.** `e2e/sprint-12.spec.ts` percorre todos os
   botões das quatro rotas em 1440×900, também sobre `.on-dark` e `.on-accent`.
   Para cada um, com o hover concluído: o texto antigo fica todo fora da
   janela (caixas), a cópia ocupa a janela, o preenchimento está completo, o
   fundo do botão é a cor do preenchimento, todo pixel do interior (com a cópia
   escondida) é a cor do preenchimento e cada pixel da borda é uma mistura do
   preenchimento com a cor logo fora. Um teste de controle remove o
   `data-filled` e confirma que a varredura enxerga o fio.
4. **Movimento no mobile (RF-04).** O fluxo "Início" → projeto → fechar não
   reproduziu a tela só com o degradê em laboratório (Chromium Pixel 7, WebKit
   iPhone 13 e 390×844). A causa **não está confirmada**: depende da
   verificação em aparelho real (PRD, Sprint 12). As correções que valem
   qualquer que seja a causa entraram: com o modal aberto os cards não montam
   viewer nem pedem GLB e os montados pausam (o laço de render deixa de agendar
   quadros); a perda do contexto WebGL (`webglcontextlost`) devolve o card à
   capa e leva o modal à aba "Imagens" (ou à capa) com um aviso; e fechar um
   modal aberto a partir de "Início" leva o foco ao primeiro card, o que traz a
   grade para a tela.

## Alternativas

| Opção | Por que não |
|---|---|
| CSS e WAAPI (`lib/motion.ts`) | Não entregam timelines sequenciadas e interrompíveis com uma API só; o responsável pediu GSAP. WAAPI segue no modal e nas abas |
| Motion (antigo Framer Motion) | Mais pesado que o núcleo do GSAP para o que se usa aqui |
| View Transitions API | Não cobre o hover e tem suporte desigual |
| Animar `color` e `background-color` | Repinta a cada quadro; as camadas em `transform` não |

## Orientações das skills que moldaram o código

- **`animate`:** o hover é de frequência média e tem propósito de feedback, então
  fica rápido (350 ms entrada, 250 ms saída, `--ease-out`) e interrompível; só
  `transform`/`opacity`; nenhum `scale(0)`; entradas de peças partem de
  `scale(0.92)` com opacidade; hover só com ponteiro preciso; movimento reduzido
  entrega a troca de cor sem deslocamento, não "nada".
- **`choreograph`:** uma entrada por contêiner (a página nova não anima junto
  com as faixas); as duas faixas se sobrepõem com 80 ms de defasagem (leitura
  como um gesto, não como fila); saídas mais curtas que entradas (220 ms contra
  400 ms); o cursor e o foco não bloqueiam o autoplay para sempre: uma ação
  explícita ("Continuar", "Repetir") prevalece sobre o cursor parado na cena.
- **`animation-performance`:** nada de `will-change` por antecipação; nada de
  variável CSS herdada sendo animada; as faixas são um strip `sticky` do tamanho
  da janela, não da página (camada pequena); o que dispara `gsap.set` roda uma
  vez por botão.
- **`emil-design-eng`:** pressão de `scale(0.97)` mantida; botão desabilitado ou
  carregando não anima; a origem do preenchimento é a borda de entrada.
- **`lf-web-performance`:** o GSAP entra no pacote inicial (necessário no hover e
  na transição de qualquer página); a medição de INP em laboratório e a série de
  Lighthouse estão em `docs/PERFORMANCE_VALIDATION_REPORT.md`; a cena da parceria
  é um chunk próprio, fora do carregamento inicial das outras rotas.
- **`web-design-guidelines`:** `prefers-reduced-motion` respeitado em todo o GSAP;
  `aria-live` só para ações do usuário; alvos de toque ≥ 44 px nos controles das
  cenas; foco visível; sem `transition: all`; nenhuma imagem sem `alt`.

## Pares de cor do hover

Todos usam só tokens existentes (PRD 8.2). Em faixas escuras (`.on-dark`, como o
hero com foto) o hover do primário e do contorno vai para o claro, para o botão
não se fundir ao fundo; o PRD previa só o par para fundos claros. O botão
WhatsApp mantém texto escuro (`--color-fg`) sobre o verde (contraste ≈ 10:1);
texto branco sobre `--color-whatsapp` não passa em contraste.

| Variante | Repouso | Hover (fundo claro) | Hover (`.on-dark`) |
|---|---|---|---|
| Primário | `accent` / `on-accent` | `ink-900` / `hero-text` | `hero-text` / `ink-900` |
| Contorno | transparente / `fg` | `fg` / `bg` | `hero-text` / `ink-900` |
| Escuro | `ink-900` / `hero-text` | `accent` / `on-accent` | — |
| WhatsApp | `whatsapp` / `fg` | `whatsapp-strong` / `fg` | — |

O sublinhado dos links do cabeçalho usa `accent`, como pedido; ele é um reforço
decorativo (o texto também muda de cor no hover), então seu contraste baixo
contra o fundo não é o único sinal. O item da página atual mantém o sublinhado
fixo em `fg`.

## Consequências

- **JS inicial:** 133,0 KiB gzip (era 104,0 KiB antes da sprint), dentro do
  limite de 170 KiB. A cena da parceria fica num chunk de 3,6 KiB gzip.
- **Licença:** o GSAP 3.15 usa a "Standard 'no charge' license"
  (https://gsap.com/standard-license). O responsável deve ler os termos e
  registrar a aceitação aqui antes do go-live (DP-19). Enquanto isso o ADR fica
  com status de aceite condicionado.
- **Limite conhecido:** o primeiro hover em um botão cria os `CustomEase` e o
  estado inicial das camadas; com a CPU 4× mais lenta esse é o evento mais
  longo medido (56 a 88 ms em duas execuções, abaixo dos 200 ms do RNF-03).
- **Revisão futura:** se a licença não for aceita, o hover e a transição podem
  migrar para CSS/WAAPI mantendo `ButtonFace`, os tokens e os testes de
  comportamento; só os módulos `hooks/` e `partnershipPlayer.ts` mudariam.

## Verificação

Testes Vitest (`useHoverMotion`, `RouteTransition`, `PartnershipScene`,
`AssemblyScene`), E2E (`sprint-10.spec.ts`, `csp-validation.spec.ts`) e a
medição de INP de laboratório com a CPU 4× mais lenta. Resultados em
`docs/PERFORMANCE_VALIDATION_REPORT.md` e `docs/ACCESSIBILITY_REPORT.md`.
