# Relatório de validação de performance — linhas de base (Sprint 2, 4 e 7)

> **Relatório histórico de 2026-12-07.** A série inclui `/contato`, que hoje é
> um redirect 301 para `/seja-cliente`, e foi medida antes da remoção do banco e
> do Admin. Os números continuam úteis como referência de laboratório, mas não
> descrevem a árvore atual; reavalie antes de citá-los como estado presente.

**Data:** 2026-12-07 · **Rotas:** `/`, `/projetos`, `/contato`,
`/seja-cliente` (série consolidada da Sprint 7) · **Classificação: laboratório
local** — não é produção e não é dado de campo. Reavaliar na homologação
(S8) e no go-live (S9).

## Condições da medição

| Item | Valor |
|---|---|
| Ferramenta | Lighthouse **13.7.0** (via `npx lighthouse`) |
| Navegador | Google Chrome 156.0.8078.48 (`--headless=new`), macOS 27.2.1 arm64 |
| Servidor | Django `runserver` local (Python 3.15), `VITE_DEV_MODE=False`, bundle Vite de produção servido por WhiteNoise |
| URL | `http://localhost:8000/` |
| Rede/CPU | Emulação padrão do Lighthouse (mobile: 4G simulado; desktop: preset desktop). Servidor local sem limitação |
| Conteúdo | Home com as 7 seções (RF-02), hero com imagem WebP (66,3 KiB desktop / 27,1 KiB mobile), favicon, bundle JS 86,23 KiB gzip, CSS 3,75 KiB gzip, sem fontes externas (DP-09), sem 3D (S4) |
| Revisão medida | Sprint 2 concluída, incluindo o favicon; a série foi re-medida por inteiro após a última alteração na árvore |
| Cache do navegador | Vazio em cada execução (execução independente do Lighthouse) |

Comando reproduzível:

```bash
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  scripts/measure_lighthouse_home.sh /tmp/lighthouse-home
```

## Metas (RNF-03)

Performance ≥ 91 (mediana de 5 execuções) por rota e perfil; LCP ≤ 2,5 s
mobile; CLS ≤ 0,05; TBT ≤ 150 ms; Lighthouse SEO = 100.

## Resultados — mobile (5 execuções válidas, emulação mobile padrão)

| Execução | Performance | LCP (s) | CLS | TBT (ms) | SEO | Acessibilidade | Boas práticas |
|---|---|---|---|---|---|---|---|
| 1 | 100 | 1,136 | 0,00 | 0 | 100 | 100 | 100 |
| 2 | 100 | 1,206 | 0,00 | 0 | 100 | 100 | 100 |
| 3 | 100 | 1,208 | 0,00 | 0 | 100 | 100 | 100 |
| 4 | 100 | 1,213 | 0,00 | 0 | 100 | 100 | 100 |
| 5 | 100 | 1,206 | 0,00 | 0 | 100 | 100 | 100 |
| **Mediana** | **100** | **1,206** | **0,00** | **0** | **100** | **100** | **100** |

## Resultados — desktop (5 execuções válidas, preset desktop)

| Execução | Performance | LCP (s) | CLS | TBT (ms) | SEO | Acessibilidade | Boas práticas |
|---|---|---|---|---|---|---|---|
| 1 | 100 | 0,367 | 0,00 | 0 | 100 | 100 | 100 |
| 2 | 100 | 0,366 | 0,00 | 0 | 100 | 100 | 100 |
| 3 | 100 | 0,367 | 0,00 | 0 | 100 | 100 | 100 |
| 4 | 100 | 0,367 | 0,00 | 0 | 100 | 100 | 100 |
| 5 | 100 | 0,369 | 0,00 | 0 | 100 | 100 | 100 |
| **Mediana** | **100** | **0,367** | **0,00** | **0** | **100** | **100** | **100** |

## Análise

- **Metas atendidas em ambos os perfis** — sem necessidade do plano de
  contingência de R-01 (LCP mobile 1,21 s ≤ 2,5 s).
- **SEO = 100, Boas práticas = 100, Accessibility = 100**, zero erros de
  console. A primeira série mediu 96 em Boas práticas por 404 de
  `/favicon.ico`; corrigido com favicon servido na origem e a série
  re-medida integralmente (os números acima são da série final).
- Acessibilidade = 100 no Lighthouse; auditoria manual (roteiro de
  teclado/VoiceOver/zoom/reflow) fica para a S7, conforme PRD.
- **Elemento LCP**: a auditoria dedicada `largest-contentful-paint-element`
  não retornou nó no JSON do Lighthouse 13.7.0; o candidato observado é a
  imagem do hero (`hero-*.webp`), preloaded por `media` com
  `fetchpriority="high"` no HTML inicial — classificado como `Derived`
  (inferência do preload/peso), não confirmado por nó.
- **Transferência total mobile**: 316 KiB (≤ 1.000 KiB do orçamento); JS
  inicial 86,23 KiB gzip (≤ 170 KiB); CSS 3,75 KiB gzip (≤ 50 KiB);
  fontes 0 KiB (≤ 100 KiB); hero mobile 27,1 KiB (≤ 150 KiB).
- Nenhum `.glb`, `three` ou decoder Draco no carregamento da home (Three.js
  só entra por `import()` na S4; verificação E2E dedicada chega junto).

## Dados de campo (RUM/CrUX)

**Ausentes** — o site ainda não está em produção (Fase 1 local). Conforme
RNF-03, p75 de campo (LCP/INP/CLS) passa a ser coletado após o go-live
(S9), quando houver amostra CrUX/RUM suficiente. Ausência de dados é
evidência insuficiente, não aprovação.

## Execuções excluídas

Nenhuma na série final: as 10 execuções (5 × 2 perfis) foram válidas e
comparáveis. A série anterior (pré-favicon) foi descartada após alteração
na árvore, conforme protocolo de re-medição.

---

# Rota `/projetos` — Sprint 4 (com previews 3D)

**Mesmo ambiente/versões da home.** Conteúdo: 6 cards publicados (capas WebP
de 18–41 KiB), grade React com preview 3D lazy (Three.js 0.187, chunk
`viewer` 146,78 KiB gzip, **fora do carregamento inicial**), decoder Draco
self-hosted, GLBs por viewport em hold até idle (fallback 2,5 s),
concorrência 2. Diagnóstico e correções da iteração em
`docs/adr/0002-lcp-projetos-3d-preview.md`.

Comando:

```bash
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  scripts/measure_lighthouse_home.sh /tmp/lighthouse-projetos http://localhost:8000/projetos
```

## Série inicial (pré-otimizações) — descartada

A primeira série mediu Performance mobile 80 (LCP 4,36 s) e CLS 0,12: as
capas dos cards estavam `loading="lazy"` (atraso de descoberta do elemento
LCP), a troca "Carregando projetos…" → grade deslocava o rodapé e os GLBs
disputavam banda com o LCP. Correções aplicadas (preload da capa no shell,
capa eager com `fetchpriority="high"`, reserva de altura no loading, hold
dos GLBs até idle) e série re-medida por inteiro.

## Resultados finais — mobile (5 execuções válidas)

| Execução | Performance | LCP (s) | CLS | TBT (ms) | SEO | A11y | Boas práticas |
|---|---|---|---|---|---|---|---|
| 1 | 95 | 2,712 | 0,009 | 65,5 | 100 | 100 | 100 |
| 2 | 99 | 1,504 | 0,000 | 16,0 | 100 | 100 | 100 |
| 3 | 99 | 1,506 | 0,000 | 31,5 | 100 | 100 | 100 |
| 4 | 99 | 1,504 | 0,000 | 13,5 | 100 | 100 | 100 |
| 5 | 99 | 1,431 | 0,000 | 27,0 | 100 | 100 | 100 |
| **Mediana** | **99** | **1,504** | **0,00** | **27** | **100** | **100** | **100** |

## Resultados finais — desktop (5 execuções válidas)

| Execução | Performance | LCP (s) | CLS | TBT (ms) | SEO | A11y | Boas práticas |
|---|---|---|---|---|---|---|---|
| 1 | 99 | 0,835 | 0,000 | 0 | 100 | 100 | 100 |
| 2 | 99 | 0,835 | 0,000 | 0 | 100 | 100 | 100 |
| 3 | 99 | 0,791 | 0,033 | 5,0 | 100 | 100 | 100 |
| 4 | 99 | 0,843 | 0,000 | 0 | 100 | 100 | 100 |
| 5 | 99 | 0,790 | 0,000 | 0 | 100 | 100 | 100 |
| **Mediana** | **99** | **0,835** | **0,00** | **0** | **100** | **100** | **100** |

## Análise da rota `/projetos`

- **Performance ≥ 91 (mediana): atendida** — mobile 99, desktop 99.
- **LCP mobile ≤ 2,5 s: atendido** (1,50 s). **LCP desktop ≤ 1,0 s:
  atendido** (0,835 s). **CLS ≤ 0,05: atendido** (0 em 9 de 10 execuções;
  máximo 0,033). **SEO e Boas práticas = 100; Acessibilidade = 100.**
- **Elemento LCP (Derived):** a capa do primeiro card, pré-carregada no
  HTML do shell. O risco do canvas 3D (que substitui a capa por RF-03) virar
  o elemento LCP foi neutralizado pelo hold dos GLBs até idle + preload da
  capa; fica monitorado nas reavaliações (S7/S8/S9).
- **Transferência por scroll (comportamento RF-03):** 21 MB mobile / 50 MB
  desktop quando todos os cards entram na viewport — fora do orçamento
  inicial (GLBs são lazy por design); concorrência ≤ 2 garantida por E2E.
  Mitigação futura: simplificação de malha (R-03).
- TBT ≤ 66 ms em todas as execuções válidas (meta 150 ms).

## Re-medição da home após mudanças no header (A11y)

Correção do `aria-label` da marca (texto visível como substring) mudou o
header de todas as rotas; a home foi re-medida por inteiro: Performance
100/100, LCP 1,211 s / 0,371 s, CLS 0, TBT 0, SEO/A11y/BP 100.

# Séries consolidadas — Sprint 7 (todas as rotas, 5 × 2 perfis)

Mesmo ambiente e comando das seções anteriores; CSP Report-Only ativa.
Orçamento de bundle verificado no `vite build` (comprimido): JS inicial
95,45 KiB ≤ 170 KiB, CSS 5,15 KiB ≤ 50 KiB, fontes 0, hero 66,3 KiB
≤ 150 KiB; chunk `viewer` (146,78 KiB gzip) e GLBs fora do carregamento
inicial por design.

| Rota | Perfil | Performance | LCP (s) | CLS | TBT (ms) | SEO | A11y | Boas práticas |
|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 1,210 | 0,000 | 0 | 100 | 100 | 100 |
| `/` | desktop | 100 | 0,373 | 0,000 | 0 | 100 | 100 | 100 |
| `/projetos` | mobile | 100 | 1,582 | 0,000 | 0 | 100 | 100 | 100 |
| `/projetos` | desktop | 100 | 0,569 | 0,000 | 0 | 100 | 100 | 100 |
| `/seja-cliente` | mobile | 100 | 0,905 | 0,000 | 0 | 100 | 100 | 100 |
| `/seja-cliente` | desktop | 100 | 0,246 | 0,000 | 0 | 100 | 100 | 100 |
| `/contato` | mobile | 100 | 0,906 | 0,000 | 0 | 100 | 100 | 100 |
| `/contato` | desktop | 100 | 0,245 | 0,000 | 0 | 100 | 100 | 100 |

**Todas as metas de RNF-03 atendidas** (Performance ≥ 91; LCP ≤ 2,5 s
mobile / ≤ 1,0 s desktop; CLS ≤ 0,05; TBT ≤ 150 ms) e **SEO = 100 e
Acessibilidade = 100** nas 4 rotas (RNF-09, RNF-04).

Execuções excluídas: nenhuma (as 40 execuções são válidas e comparáveis;
um outlier isolado de 96/2,785 s na 1ª execução mobile de `/projetos` não
afeta a mediana).

## Achado da iteração (fix aplicado)

A primeira série da Sprint 7 mediu `/projetos` desktop 92 (LCP 1,791 s):
o `requestIdleCallback` do hold liberava os GLBs quase imediatamente (a
main thread fica ociosa ~0,3 s após o render) e o canvas do primeiro
preview passava a ser o elemento LCP (FCP 245 ms constante com a capa
pré-carregada; o LCP acompanhava os GLBs). Correção: hold determinístico
de 2,5 s (`setTimeout`) em vez de idle — os GLBs passam a partir após o
LCP da capa em qualquer execução. Série final: `/projetos` 100/100 com
LCP 0,569 s desktop (melhor que a base da Sprint 4). O histórico está no
ADR `docs/adr/0002-lcp-projetos-3d-preview.md`.

## Dados de campo (RUM/CrUX)

Ausentes nas rotas — o site ainda não está em produção (Fase 1 local). p75
de campo após o go-live (S9); ausência de dados é evidência insuficiente,
não aprovação.

## Execuções excluídas (rota `/projetos`)

Nenhuma na série final. As séries intermediárias (pré-otimizações e pré-A11y)
foram descartadas após mudanças na árvore, conforme protocolo de re-medição;
os números ficam como histórico da iteração.

# Redesign do front-end — 2026-12-08 (laboratório local)

**Árvore medida:** HEAD `b8a0357` + alterações não commitadas do redesign
(marca oficial, tipografia slab do sistema, seções da home reestruturadas,
faixa de 3 projetos na seção de serviços, animações em resposta a ações).
Mesmo comando/ambiente das seções anteriores (Lighthouse 13.7.0, Chrome
156, `VITE_DEV_MODE=False`). Cada série verificou o modo do servidor
antes e depois (um servidor reiniciado em modo dev por outro processo
invalidou uma série em 2026-12-07; ela foi descartada).
Bundle (gzip): JS inicial 98,9 KiB ≤ 170; CSS 8,6 KiB ≤ 50; fontes 0 KiB.

| Rota | Perfil | Performance | LCP (s) | CLS | TBT (ms) | A11y | SEO | BP | Elemento LCP |
|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 1,211 | 0 | 0 | 100 | 100 | 100 | imagem do hero |
| `/` | desktop | 100 | 0,387 | 0 | 0 | 100 | 100 | 100 | imagem do hero |
| `/projetos` | mobile | 95 | **2,861** | 0 | 0 | 100 | 100 | 100 | capa do 1º card |
| `/projetos` | desktop | 100 | 0,572 | 0 | 0 | 100 | 100 | 100 | capa do 1º card |

Medianas de 5 execuções válidas por linha; nenhuma excluída.

**Achados:**
- Na primeira versão do redesign o hero mobile ficou alto e empurrou a
  imagem (pré-carregada com `fetchpriority="high"`) para baixo da dobra; o
  LCP passou a medir o subtítulo do header (enganoso: o `<h1>` animado a
  partir de `opacity: 0` não é candidato). Hero compactado no mobile: a
  imagem voltou a ser o elemento LCP (topo a 558 px em 390×844).
- **`/projetos` mobile não atinge LCP ≤ 2,5 s — problema anterior ao
  redesign.** Controle pareado em 2026-12-07 com o HEAD limpo (sem nenhuma
  alteração de front-end) mediu Performance 96 e LCP 2,712 s no mesmo
  ambiente; a série da Sprint 7 (1,582 s) não se reproduz hoje com o mesmo
  código (deriva de ambiente; outros serviços locais passaram a rodar na mesma
  máquina após a baseline). Cadeia crítica: HTML → JS (servido **sem
  compressão** pelo `runserver` local, ~315 KB; produção usa WhiteNoise
  comprimido) → `GET /api/projects/` → render da capa. Hipóteses a testar em
  experimento pareado: `preload` de `/api/projects/` no shell de
  `/projetos`; medir com estáticos comprimidos (homologação, S8 Fase 2).
- Gate RNF-03 para `/projetos` mobile: **não atendido** no laboratório local;
  manter bloqueado até a medição em homologação ou exceção aprovada.

> **Atualização (2026-12-10): superado.** As séries das Sprints 10, 11 e 12
> mediram `/projetos` mobile com Performance 100 e LCP de 1,062 s, 1,060 s e
> 1,212 s (CLS 0,001), no mesmo laboratório local. A meta de LCP ≤ 2,5 s está
> atendida no laboratório; o texto acima é o registro histórico de 2026-12-07.
> Continua valendo a medição em homologação e em produção (S8 Fase 2 e S9) e os
> dados de campo, que ainda não existem.

# Revisão do front-end — 2026-12-08 (laboratório local)

Hero com montagem isométrica em SVG inline (sem foto e sem preload),
textos ligados à rolagem, WhatsApp em dock sticky, formulário com UF/cidade
do IBGE via proxy. Mesmo ambiente e protocolo (Lighthouse 13.7.0, Chrome
156, `VITE_DEV_MODE=False`, modo verificado antes/depois de cada
série). Bundle (gzip): JS inicial 104,0 KiB ≤ 170; CSS 10,2 KiB ≤ 50.

| Rota | Perfil | Performance | LCP (s) | CLS | TBT (ms) | A11y | SEO | BP | Elemento LCP |
|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 1,057 | 0,002 | 0 | 100 | 100 | 100 | texto da pílula da montagem |
| `/` | desktop | 100 | 0,285 | 0 | 0 | 100 | 100 | 100 | texto da pílula da montagem |
| `/seja-cliente` | mobile | 100 | 1,056 | 0 | 0 | 100 | 100 | 100 | lede do cabeçalho |

Medianas de 5 execuções válidas; nenhuma excluída. `/projetos` não foi
re-medido nesta rodada (o carregamento inicial não mudou; o modal só carrega
o GLB ao abrir). Permanece a pendência de `/projetos` mobile (seção anterior).

# Sprint 10 — Início com foto, montagem em `/projetos`, GSAP e cena da parceria (laboratório local)

**Data:** 2026-12-09 · **Classificação:** laboratório local, não é produção
nem dado de campo.

## Linha de base de referência (antes da Sprint 10)

Última medição de cada rota antes desta sprint, no mesmo ambiente (seções
acima): a série consolidada da Sprint 7 e as rodadas de 2026-12-08.

| Rota | Perfil | Performance | LCP (s) | CLS | TBT (ms) | Origem | Elemento LCP |
|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 1,057 | 0,002 | 0 | Revisão 2026-12-08 | texto da pílula da montagem |
| `/` | desktop | 100 | 0,285 | 0 | 0 | Revisão 2026-12-08 | texto da pílula da montagem |
| `/projetos` | mobile | 95 | 2,861 | 0 | 0 | Redesign 2026-12-08 | capa do 1º card |
| `/projetos` | desktop | 100 | 0,572 | 0 | 0 | Redesign 2026-12-08 | capa do 1º card |
| `/seja-cliente` | mobile | 100 | 1,056 | 0 | 0 | Revisão 2026-12-08 | lede do cabeçalho |
| `/seja-cliente` | desktop | 100 | 0,246 | 0 | 0 | Sprint 7 | lede do cabeçalho |

JS inicial de referência: 104,0 KiB gzip (revisão 2026-12-08).

## Condições da medição

| Item | Valor |
|---|---|
| Ferramenta | Lighthouse **13.8.0** (`npx lighthouse`); as séries anteriores usaram a 13.7.0 |
| Navegador | HeadlessChrome 158 (`--headless=new`), macOS arm64 |
| Servidor | Django `runserver` local (`VITE_DEV_MODE=False`), bundle Vite de produção por WhiteNoise. O `runserver` não comprime: o JS (410 KB) e o CSS (69 KB) trafegam sem compressão neste laboratório; em produção o WhiteNoise comprime |
| Rede/CPU | Emulação padrão do Lighthouse (mobile: 4G simulado e CPU 4×; desktop: preset desktop) |
| Comando | `CHROME_PATH=… scripts/measure_lighthouse_home.sh <pasta> http://localhost:8000<rota>`, uma pasta por rota |
| Revisão medida | HEAD `3659be7` mais as alterações não commitadas da Sprint 10 (a série foi executada depois da última alteração de código que afeta a página; mudanças posteriores foram só de testes e documentação; o build final difere do medido em menos de 0,1 kB gzip, pelas classes que o Tailwind encontra nos arquivos de teste) |
| Cache | Vazio em cada execução |

## Resultados (medianas de 5 execuções válidas por linha)

| Rota | Perfil | Performance | LCP (s) | CLS | TBT (ms) | SEO | A11y | Boas práticas | Transferência |
|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 1,657 | 0,000 | 0 | 100 | 100 | 100 | 646 KiB |
| `/` | desktop | 100 | 0,408 | 0,000 | 0 | 100 | 100 | 100 | 661 KiB |
| `/projetos` | mobile | 100 | 1,062 | 0,001 | 0 | 100 | 100 | 100 | 674 KiB |
| `/projetos` | desktop | 100 | 0,292 | 0,000 | 0 | 100 | 100 | 100 | 674 KiB |
| `/seja-cliente` | mobile | 100 | 1,056 | 0,000 | 0 | 100 | 100 | 100 | 495 KiB |
| `/seja-cliente` | desktop | 100 | 0,286 | 0,000 | 0 | 100 | 100 | 100 | 495 KiB |

Metas de RNF-03: Performance ≥ 91, LCP ≤ 2,5 s mobile e ≤ 1,0 s desktop,
CLS ≤ 0,05, TBT ≤ 150 ms, transferência mobile ≤ 1.000 KiB — **todas
atendidas nas três rotas**; SEO e Acessibilidade = 100.

Execuções individuais de LCP (s), em ordem:

| Rota e perfil | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| `/` mobile | 1,662 | **3,461** | 1,656 | 1,657 | 1,582 |
| `/` desktop | 0,468 | 0,408 | 0,406 | 0,410 | 0,408 |
| `/projetos` mobile | **3,336** | 1,062 | 1,061 | 1,063 | 1,061 |
| `/projetos` desktop | 0,351 | 0,293 | 0,291 | 0,291 | 0,292 |
| `/seja-cliente` mobile | 1,057 | 1,056 | 1,055 | 1,057 | 1,056 |
| `/seja-cliente` desktop | 0,285 | 0,286 | 0,286 | 0,286 | 0,286 |

Execuções excluídas: nenhuma. Duas execuções mobile ficaram isoladas
(`/` execução 2: Performance 84, LCP 3,461 s; `/projetos` execução 1:
Performance 85, LCP 3,336 s). Ambas são a primeira execução depois de uma
pausa do servidor (arranque a frio) e não se repetiram nas quatro execuções
seguintes; ficam na série e não alteram a mediana. A cena da parceria só
foi medida por inteiro em `/seja-cliente` (a rota carrega o chunk dela).

## Elemento LCP de `/`

O LCP de `/` é a **imagem do hero** (`section.on-dark > div.home-hero__media >
picture > img`), confirmado de duas formas: no insight `lcp-breakdown-insight`
do Lighthouse (nó `…PICTURE,4,IMG`) e no teste E2E, que lê
`PerformanceObserver` de `largest-contentful-paint` em 360 e 1280 px.
Decomposição no mobile (execução 3): tempo até o primeiro byte 3 ms, atraso
de início do recurso 7 ms, download 7 ms, atraso de renderização 64 ms. O
recurso começa cedo porque o shell o pré-carrega (`<link rel="preload"
imagesrcset media fetchpriority="high">`) e o `<img>` repete o mesmo
`srcset`: uma única variante é baixada por carregamento.

No emulador mobile do Lighthouse (412 px × DPR 1,75), o navegador escolheu
`hero-mobile-960.avif` (57,4 KiB); em 360 px com DPR 1 escolhe a de 480 px
(20,4 KiB).

## Orçamento de bundle (`vite build`, comprimido)

| Item | Medido | Limite |
|---|---|---|
| JS inicial (`index-*.js`) | 133,0 KiB gzip (136,24 kB no relatório do Vite) | 170 KiB |
| CSS | 11,9 KiB gzip | 50 KiB |
| Fontes | 0 KiB | 100 KiB |
| Imagem do hero | de 20,4 a 106,3 KiB em AVIF; de 26,7 a 148,7 KiB em WebP | 150 KiB por variante (70 KiB a de 720 px mobile: 38,0 KiB AVIF, 52,2 KiB WebP) |
| Chunk `PartnershipScene` | 3,6 KiB gzip | 15 KiB |
| GSAP (`gsap` + `CustomEase` + `@gsap/react`) | ≈ 32,4 KiB gzip | 35 KiB |
| Chunk `viewer` e GLB | fora do carregamento inicial | — |

O JS inicial passou de 104,0 KiB (referência) para 133,0 KiB gzip; o aumento é
o GSAP, que o hover e a transição de rota usam em todas as páginas.

## INP e transição em laboratório

- **INP (Event Timing, CPU 4× mais lenta, teste E2E `sprint-10.spec.ts`):** a
  maior duração entre 142 eventos de hover, clique, troca de etapa e
  navegação foi **88 ms** na primeira execução e 56 ms na última (sempre o
  primeiro hover de um botão, que cria as curvas e o estado das camadas),
  contra o limite de 200 ms.
- **Transição de rota (Chrome real, CPU sem limite):** primeira faixa
  coberta (> 90%) em 100 ms, troca da página em ≈ 235 ms, fim em **633 ms** (limite de 700 ms);
  rolagem no topo e foco no `<main>` ao final.

## Comparação com a linha de base

| Rota e perfil | Antes | Depois | Observação |
|---|---|---|---|
| `/` mobile | LCP 1,057 s | 1,657 s | Elemento LCP passou de texto para a foto (20 a 57 KiB); dentro da meta de 2,5 s, sem acionar a contingência de R-15 |
| `/` desktop | 0,285 s | 0,408 s | Idem; meta de 1,0 s atendida |
| `/projetos` mobile | 2,861 s (Perf. 95) | 1,062 s (Perf. 100) | A mudança não toca o LCP da rota (capa do 1º card). A diferença vem do ambiente: a medição de 2026-12-08 já havia sido atribuída à deriva do laboratório (outros serviços na mesma máquina); não é um ganho atribuível a esta sprint |
| `/projetos` desktop | 0,572 s | 0,292 s | Idem |
| `/seja-cliente` | 1,056 s mobile / 0,246 s desktop | 1,056 s / 0,286 s | Praticamente igual; o chunk da cena não atrasa o LCP |

Uma série de cinco execuções não prova qual mudança causou cada variação; as
comparações acima descrevem o que foi medido.

## Limitações

- Laboratório local com `runserver` sem compressão; produção (WhiteNoise
  comprimido) tende a melhorar os números de transferência e de JS.
- Sem dados de campo (CrUX/RUM): o INP de campo (p75 ≤ 200 ms) depende do
  go-live.
- A foto do hero depende da confirmação do direito de uso (DP-18).

# Sprint 11 — revisão da Sprint 10: console, hover, modal, cenas em paisagem e mobile (laboratório local)

**Data:** 2026-12-09 · **Classificação:** laboratório local, não é produção
nem dado de campo.

## Condições da medição

| Item | Valor |
|---|---|
| Ferramenta | Lighthouse **13.8.0** (`npx lighthouse`), HeadlessChrome 158 (`--headless=new`), macOS arm64 |
| Servidor | Django `runserver` local (`VITE_DEV_MODE=False`), bundle Vite de produção por WhiteNoise, sem compressão (como na Sprint 10) |
| Rede/CPU | Emulação padrão do Lighthouse (mobile: 4G simulado e CPU 4×; desktop: preset desktop) |
| Comando | `CHROME_PATH=… scripts/measure_lighthouse_home.sh <pasta> http://localhost:8000<rota>`, uma pasta por rota |
| Revisão medida | HEAD `3659be7` mais as alterações não commitadas das Sprints 10 e 11. A série canônica (C) é do build final: depois dela só mudaram testes, documentação e o PRD |
| Cache | Vazio em cada execução |

## Resultados (medianas de 5 execuções válidas por linha, série C)

A série **C** é a canônica: foi medida no build final, sem nenhuma alteração de
código depois dela (só testes, documentação e o PRD). Duas séries anteriores
estão listadas mais abaixo, com as suas condições.

| Rota | Perfil | Performance | LCP (s) | CLS | TBT (ms) | SEO | A11y | Boas práticas | Transferência |
|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 1,661 | 0,000 | 0 | 100 | 100 | 100 | 653 KiB |
| `/` | desktop | 100 | 0,408 | 0,000 | 0 | 100 | 100 | 100 | 669 KiB |
| `/projetos` | mobile | 100 | 1,060 | 0,001 | 0 | 100 | 100 | 100 | 681 KiB |
| `/projetos` | desktop | 100 | 0,633 | 0,000 | 0 | 100 | 100 | 100 | 681 KiB |
| `/seja-cliente` | mobile | 100 | 1,056 | 0,000 | 0 | 100 | 100 | 100 | 506 KiB |
| `/seja-cliente` | desktop | 100 | 0,606 | 0,000 | 0 | 100 | 100 | 100 | 506 KiB |

Metas de RNF-03: Performance ≥ 91, LCP ≤ 2,5 s mobile e ≤ 1,0 s desktop,
CLS ≤ 0,05, TBT ≤ 150 ms, transferência mobile ≤ 1.000 KiB — **todas
atendidas nas três rotas** (SEO e Acessibilidade = 100 nas 30 execuções).

Execuções individuais de LCP (s), em ordem, na série C:

| Rota e perfil | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| `/` mobile | 1,659 | 1,666 | 1,659 | **3,465** | 1,661 |
| `/` desktop | 0,410 | 0,390 | 0,408 | 0,410 | 0,406 |
| `/projetos` mobile | 1,058 | 1,060 | 1,065 | 1,077 | 1,060 |
| `/projetos` desktop | 0,634 | 0,633 | 0,614 | 0,620 | 0,636 |
| `/seja-cliente` mobile | 1,057 | 1,056 | **3,307** | 1,056 | 1,056 |
| `/seja-cliente` desktop | 0,606 | 0,645 | 0,285 | 0,646 | 0,288 |

Execuções excluídas: nenhuma. Duas execuções mobile ficaram isoladas (`/`
execução 4: Performance 84, LCP 3,465 s; `/seja-cliente` execução 3:
Performance 85, LCP 3,307 s), no mesmo padrão da Sprint 10: oscilações isoladas
de laboratório que não se repetiram nas execuções vizinhas; ficam na série e não
alteram a mediana. O LCP desktop de `/seja-cliente` é bimodal (≈ 0,29 s ou
≈ 0,61–0,65 s) e só a mediana (0,606 s) fica no lado mais lento desta vez.

### As três séries da Sprint 11

A máquina de medição não estava quieta durante a sessão (indexadores do macOS,
navegadores abertos, carga entre 6 e 22 no `uptime`), e o servidor local
caiu duas vezes. Por isso foram feitas três séries completas de 30
execuções; **nenhuma foi descartada por resultado**:

| Série | Build | Condição | `/` mobile (LCP) | `/projetos` desktop (LCP) | `/seja-cliente` desktop (LCP) |
|---|---|---|---|---|---|
| A | anterior ao último ajuste do CSS da montagem | máquina mais quieta | 1,659 s | 0,632 s | 0,290 s |
| B | final | máquina carregada | **2,715 s** (Perf. 96) | 0,639 s | 0,291 s |
| **C** | **final** | carga moderada | 1,661 s | 0,633 s | 0,606 s |

- A diferença entre os builds de A e do final é um único valor de CSS
  (`transform` de um grupo SVG da montagem de `/projetos`); `/` e `/seja-cliente`
  não têm a montagem.
- Na série B, três das cinco execuções mobile de `/` (84, 84 e 96) e duas de
  `/seja-cliente` (85 e 85) saíram lentas, e a mediana de `/` mobile ficou em
  2,715 s, **acima** dos 2,5 s da meta. Minha inferência é competição de CPU
  na máquina (o mesmo build repetiu 1,661 s na série C e 1,659 s na A), não uma
  regressão do código, mas não há prova disso. O resultado fica registrado aqui
  em vez de omitido; o gate usa a série C por ser a medição completa mais
  recente do build final, e a decisão de aceitá-la fica com o responsável.
- Uma variação entre séries não prova qual mudança a causou; a faixa de ruído
  deste laboratório (≈ 2× no LCP desktop e ≈ 2 s nas execuções frias do mobile)
  é maior que qualquer efeito esperado desta sprint.

Capturas que **falharam** e foram refeitas (nenhuma tem resultado):

- uma `NO_NAVSTART` na primeira tentativa da série A, que rodou sem
  `CHROME_PATH`; a série foi descartada e repetida inteira com o Chrome
  indicado;
- duas `CHROME_INTERSTITIAL_ERROR` na série A (`/projetos` desktop, execução 3, e
  `/seja-cliente` mobile, execução 1): o servidor local caiu no meio da
  série e ficou fora do ar; o ambiente foi subido de novo e as
  execuções que faltavam foram repetidas com o mesmo comando.

## Elemento LCP

- `/`: a imagem do hero, como na Sprint 10 (a mudança de folga do hero não
  alterou o candidato).
- `/projetos` desktop: a **capa do primeiro card** (`img.project-card__cover`,
  confirmada no insight `lcp-breakdown-insight`). Na Sprint 10 o candidato era
  o texto da pílula da montagem, e o card ficava abaixo da primeira dobra; com o
  cabeçalho em paisagem, mais baixo, a capa passa a aparecer na primeira dobra.
  O LCP de 0,29 s subiu para 0,633 s, dentro do limite de 1,0 s do desktop, e é
  o mesmo comportamento esperado de uma página com imagem de capa pré-carregada.
- `/seja-cliente`: o texto de abertura, sem mudança.

## Orçamento de bundle (`vite build`, comprimido)

| Item | Medido | Limite | Sprint 10 |
|---|---|---|---|
| JS inicial (`index-*.js`) | 137,3 KiB gzip | 170 KiB | 133,0 KiB |
| CSS | 13,0 KiB gzip | 50 KiB | 11,9 KiB |
| Chunk `PartnershipScene` | 4,9 KiB gzip | 15 KiB | 3,6 KiB |
| GSAP (`gsap` + `CustomEase` + `@gsap/react`) | ≈ 32,4 KiB gzip | 35 KiB | ≈ 32,4 KiB |

O JS inicial cresceu 4,3 KiB: o modal passou de WAAPI para GSAP, e entraram o
`DotFace`, o hover dos controles redondos e o reposicionamento da cena. O chunk
da cena cresceu 1,3 KiB (gear, selos, balões e o novo roteiro).

## INP e animações em laboratório (CPU 4× mais lenta, Event Timing)

| Teste | Maior duração | Eventos |
|---|---|---|
| `sprint-10.spec.ts` (hover, clique, etapa, vista explodida, navegação) | **72 ms** | 170 |
| `sprint-11.spec.ts` (abrir e fechar o modal, trocar de aba, hover do "X", hover do WhatsApp flutuante, etapas da parceria, navegação) | **64 ms** | 212 |

Limite: 200 ms. Nas duas séries o maior valor é o primeiro `pointerenter` de um
botão (cria as curvas e o estado das camadas).

**Ressalva sobre o viewer 3D.** O teste do modal bloqueia o download dos `.glb`
(`route.abort`) para medir só as animações. Com o GLB carregando, a CPU 4× e a
renderização por software do Chromium headless, a criação do viewer (importar o
Three.js, decodificar o Draco, compilar os shaders) bloqueou a thread principal
por até **4,4 s**, e os eventos de ponteiro que chegaram nesse intervalo
registraram essa duração. É o custo do viewer, anterior a esta sprint (S4), e
não de uma interação. O que a Sprint 11 fez a respeito: o viewer só é criado
**depois** que o card termina de entrar, e é pausado quando a saída começa.
Reduzir o custo da criação do viewer (por exemplo, com `requestIdleCallback`
fatiado ou um worker) fica como melhoria futura; em aparelho real, com GPU, o
custo é bem menor, mas isso não foi medido.

## Correção descoberta na medição: suavização de quadros do GSAP

Com o viewer rodando, o fechamento do modal levava de 0,5 s a mais de 5 s, em
vez de 200 ms. A causa é a suavização de quadros padrão do GSAP (um quadro
maior que 500 ms avança só 33 ms), que estica uma animação curta depois de um
quadro longo. `gsap.ticker.lagSmoothing(0)` (em `lib/gsapMotion.ts`) faz a
animação terminar no tempo certo, pulando em vez de se arrastar. Depois disso o
E2E de console limpo, que fecha o modal com o viewer ativo, deixou de ficar
preso (antes o modal permanecia mais de 5 s), e no Chrome com GPU o
fechamento com o viewer ativo levou ≈ 220 ms. O tempo de 200 ms do fechamento
só foi medido com precisão sem o viewer (E2E "abre subindo em ≤ 400 ms e fecha
em ≤ 250 ms", com o GLB bloqueado).

## Console no modo de desenvolvimento (RNF-05)

Roteiro: as cinco rotas, hover em botões, abrir o modal, trocar de aba, fechar,
trocar de rota. Antes (Sprint 10): cerca de 80 violações de CSP por
carregamento. Depois: **zero erro, zero aviso e zero `securitypolicyviolation`**,
tanto contra o servidor do Vite (modo de desenvolvimento) quanto no build de
produção. Só resta a linha informativa do React DevTools.

## Limitações

- Laboratório local com `runserver` sem compressão; produção (WhiteNoise
  comprimido) tende a melhorar os números de transferência e de JS.
- Sem dados de campo (CrUX/RUM): o INP de campo (p75 ≤ 200 ms) depende do
  go-live.
- Os testes de toque e de menu mobile usam emulação do Chromium; o que só
  aparece em hardware (hover preso, barra de endereço, teclado virtual,
  `safe-area`) precisa ser confirmado num celular real.

---

# Sprint 12 — revisão da S11

Medido em 2026-12-10 sobre o build final desta sprint (alterações ainda não
commitadas sobre o HEAD `3659be7`).

## Condições da medição

Mesmas da Sprint 11: Lighthouse 13.8.0 (`npx lighthouse`), HeadlessChrome 158
(`--headless=new`), Django `runserver` local
(`VITE_DEV_MODE=False`), bundle de produção por WhiteNoise sem compressão, cache
vazio em cada execução, `scripts/measure_lighthouse_home.sh <pasta> <url>`. Antes
da série foram encerrados os Chromium órfãos de sondas anteriores, que ocupavam
a CPU.

## Resultados (medianas de 5 execuções por linha)

| Rota | Perfil | Performance | LCP (s) | CLS | TBT (ms) | SEO | A11y | Boas práticas | Transferência |
|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 1,659 | 0,000 | 0 | 100 | 100 | 100 | 655 KiB |
| `/` | desktop | 100 | 0,410 | 0,000 | 0 | 100 | 100 | 100 | 671 KiB |
| `/projetos` | mobile | 100 | 1,212 | 0,001 | 0 | 100 | 100 | 100 | 683 KiB |
| `/projetos` | desktop | 100 | 0,635 | 0,000 | 0 | 100 | 100 | 100 | 683 KiB |

Metas de RNF-03 (Performance ≥ 91, LCP ≤ 2,5 s mobile e ≤ 1,0 s desktop, CLS ≤ 0,05,
TBT ≤ 150 ms): **atendidas**. Execuções individuais de Performance: `/` mobile
100, 100, 99, 100, 100; as demais linhas, 100 nas cinco. LCP de `/` mobile: 1,659,
1,658, 1,884, 1,660, 1,657 s. Execuções excluídas: nenhuma. O LCP mobile de
`/projetos` (1,212 s) é maior que o da S11 (1,060 s) em todas as cinco execuções,
com variação de 3 ms entre elas; não investiguei a causa, e a meta de 2,5 s tem
folga.

## Orçamento de bundle

| Item | Medido | Limite | Sprint 11 |
|---|---|---|---|
| JS inicial (`index-*.js`) | 137,5 KiB gzip | 170 KiB | 137,3 KiB |
| CSS | 13,1 KiB gzip | 50 KiB | 13,0 KiB |
| Chunk `PartnershipScene` | 4,9 KiB gzip | 15 KiB | 4,9 KiB |

## INP e animações em laboratório (CPU 4× mais lenta, Event Timing)

| Teste | Maior duração | Eventos |
|---|---|---|
| `sprint-12.spec.ts`: toque num projeto de "Início" (390×844) até o modal completo, e fechar | **64 ms** (toque até o modal com as faixas em `idle`: 992 ms) | 78 |
| `sprint-12.spec.ts`: hover em todos os botões de `/` (1440×900) | **24 ms** | 70 |

Limite: 200 ms. Na rodada final completa (2 workers em paralelo) o INP de
laboratório do teste da S10 mediu **200 ms** (72 ms na S10; o primeiro
`pointerenter` do dia com a CPU 4×), exatamente no limite, e os testes da S11 e da
S12 mediram 96, 56 e 24 ms. Não investiguei a oscilação; as durações do Event
Timing são arredondadas a 8 ms. O teste bloqueia os `.glb` (`route.abort`), como os das sprints
anteriores, para medir só as interações; a ressalva sobre o custo de criação do
viewer da S11 continua valendo.

## Carga 3D com o modal aberto

Antes, os previews dos cards continuavam a carregar GLBs de até ~17 MB atrás do
modal (o `setPaused` só pausava os já montados, e o laço de render de um viewer
pausado continuava agendando `requestAnimationFrame`, voltando a desenhar quando o
observador de visibilidade disparava). Agora o carregador não inicia nenhum card
enquanto pausado, e o laço pausado cancela o quadro agendado. O E2E móvel
confirma: com o modal aberto a partir de "Início", nenhum card passa de `queued`,
nenhum `<canvas>` de card existe e há no máximo uma requisição `.glb` (a do
modal). Isso reduz a pressão de memória e de contextos WebGL (até 3 antes) que é
a hipótese H1 do relatório do responsável; **se H1 é a causa não foi confirmado**
(ver `docs/ACCESSIBILITY_REPORT.md`, pendências).

## Limitações

- Laboratório local com `runserver` sem compressão e sem GPU real.
- Sem aparelho real: nada do fluxo móvel foi medido num iPhone ou num Android.
- Sem dados de campo (CrUX/RUM).

# Sprint 13 — alinhamento de UF e Cidade em `/seja-cliente`

Medido em 2026-12-10 sobre o build desta sprint (alterações ainda não
commitadas sobre o HEAD `3659be7`).

## Condições da medição

As da Sprint 12: Lighthouse 13.8.0 (`npx lighthouse`), `--headless=new`, Django
`runserver` local (`VITE_DEV_MODE=False`),
bundle de produção por WhiteNoise sem compressão, cache vazio em cada execução,
`scripts/measure_lighthouse_home.sh /tmp/lh-s13 http://localhost:8000/seja-cliente`.

## Resultados (medianas de 5 execuções por linha)

| Rota | Perfil | Performance | LCP (s) | CLS | TBT (ms) | SEO | A11y | Boas práticas | Transferência |
|---|---|---|---|---|---|---|---|---|---|
| `/seja-cliente` | mobile | 100 | 1,212 | 0,000 | 27 | 100 | 100 | 100 | 508 KiB |
| `/seja-cliente` | desktop | 100 | 0,289 | 0,0001 | 0 | 100 | 100 | 100 | 508 KiB |

Metas de RNF-03 e RNF-04 (CLS ≤ 0,05, Accessibility = 100): **atendidas**. As
cinco execuções de cada perfil tiveram Performance, Accessibility, SEO e Boas
práticas em 100; TBT mobile de 25 a 72 ms (a de 72 ms foi a primeira da série).
Execuções excluídas: nenhuma. A medição inclui a cena da parceria (chunk
separado).

## Orçamento de bundle

| Item | Medido | Limite | Sprint 12 |
|---|---|---|---|
| JS inicial (`index-*.js`) | 132,4 KiB gzip (135.602 bytes) | 170 KiB | 137,5 KiB |
| CSS | 12,8 KiB gzip (13.109 bytes) | 50 KiB | 13,1 KiB |

Medido com `gzip -9` sobre `frontend/dist`. A sprint não mudou código de JS
(só 8 linhas de CSS e specs); a queda de 5 KiB no JS em relação à S12 vem de
outras alterações da árvore ou do método de medição, e **não foi investigada**.

## Limitações

- Laboratório local com `runserver` sem compressão e sem GPU real.
- Só `/seja-cliente` foi medida nesta sprint, como pede o roteiro.
- Sem dados de campo (CrUX/RUM).

# Transição de páginas, telas grandes e aviso do CNPJ — LCP (laboratório local)

Medido em 2026-12-11 (22:01–22:09 UTC) sobre o HEAD `cfe9486` mais as
alterações não commitadas desta rodada: a nova transição de rota (esmaece e
sobe, sem faixas), o container fluido e os degraus da fonte raiz em telas a
partir de 1920 px, o modal de projeto num portal e o aviso de segurança sob o
CNPJ. **Classificação:** laboratório local, não é produção nem dado de campo.

## Condições da medição

| Item | Valor |
|---|---|
| Ferramenta | Lighthouse **13.8.0** (`npx lighthouse@13.8.0`), Google Chrome 159.0.8154.59 (`--headless=new`), macOS arm64 |
| Rede/CPU | Emulação padrão do Lighthouse (mobile: 412×823, DPR 1,75, 4G simulado e CPU 4×; desktop: preset desktop) |
| Comando | `CHROME_PATH=… scripts/measure_lighthouse_home.sh <pasta> <url>`, uma pasta por rota |
| Cache | Vazio em cada execução |
| Região | Não configurada (máquina local) |
| Terceiros | Nenhum na carga inicial (as APIs são do próprio Django) |
| Máquina | Não estava quieta: carga entre 4,6 e 9,1 no `uptime` (VS Code, outro navegador decodificando vídeo) |

Duas séries completas (3 rotas × 2 perfis × 5 execuções), com servidores
diferentes:

- **Série A (canônica, comparável às anteriores):** Django `runserver` na porta
  8010 com `VITE_DEV_MODE=False`, sem compressão, como nas Sprints 10 a 13.
- **Série B (próxima de produção, complementar):** gunicorn na porta 8011
  (`gthread`, 2 workers × 2 threads) com `DEBUG=False`, WhiteNoise comprimindo e
  `Cache-Control: immutable`. É a primeira medição com compressão: o JS sai com
  135,6 KB em vez de 413 KB.

## Resultados — série A (`runserver`, sem compressão)

| Rota | Perfil | Performance | LCP (s) | FCP (s) | CLS | TBT (ms) | SEO | A11y | Boas práticas | Transferência |
|---|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 99 | 2,028 | 1,204 | 0,000 | 0 | 100 | 100 | 100 | 653 KiB |
| `/` | desktop | 100 | 0,462 | 0,283 | 0,000 | 0 | 100 | 100 | 100 | 668 KiB |
| `/projetos` | mobile | 100 | 1,204 | 1,204 | 0,001 | 0 | 100 | 100 | 100 | 679 KiB |
| `/projetos` | desktop | 100 | 0,625 | 0,284 | 0,000 | 0 | 100 | 100 | 100 | 679 KiB |
| `/seja-cliente` | mobile | 100 | 1,202 | 1,202 | 0,000 | 0 | 100 | 100 | 100 | 507 KiB |
| `/seja-cliente` | desktop | 100 | 0,282 | 0,282 | 0,000 | 0 | 100 | 100 | 100 | 507 KiB |

Execuções individuais de LCP (s), em ordem:

| Rota e perfil | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| `/` mobile | **3,453** | 1,654 | 1,653 | 2,028 | **3,481** |
| `/` desktop | 0,462 | 0,403 | 0,463 | 0,403 | 0,463 |
| `/projetos` mobile | **3,338** | 1,203 | 1,203 | **3,328** | 1,204 |
| `/projetos` desktop | 0,624 | 0,625 | 0,810 | 0,625 | 0,624 |
| `/seja-cliente` mobile | 1,203 | 1,202 | 1,202 | 1,202 | **3,327** |
| `/seja-cliente` desktop | 0,282 | 0,282 | 0,282 | 0,282 | 0,282 |

Execuções excluídas: nenhuma. As cinco execuções lentas (Performance 84 ou 85)
repetem o padrão das Sprints 10 e 11. Na execução 1 de `/` mobile, que é lenta,
a rede é idêntica à da execução 2, que é rápida (mesmos bytes e mesma ordem), mas
o trabalho na thread principal sobe de 464 para 1.166 ms, há uma tarefa de 134 ms
no início, e o FCP observado sobe de 69 para 346 ms. A minha inferência é
competição de CPU na máquina, multiplicada pelo CPU 4× simulado, e não uma
regressão de código. Há uma ressalva: a execução 4 de `/` mobile (2,028 s) tem a
mesma rede, a mesma CPU e o mesmo LCP observado (71 ms) da execução 2 (1,654 s);
a diferença está só na simulação (Lantern), como o 1,884 s da Sprint 12.

## Resultados — série B (gunicorn + WhiteNoise comprimido)

| Rota | Perfil | Performance | LCP (s) | FCP (s) | CLS | TBT (ms) | Transferência |
|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 1,502 | 0,752 | 0,000 | 0 | 323 KiB |
| `/` | desktop | 100 | 0,402 | 0,202 | 0,000 | 0 | 339 KiB |
| `/projetos` | mobile | 100 | 0,752 | 0,752 | 0,001 | 0 | 349 KiB |
| `/projetos` | desktop | 100 | 0,464 | 0,203 | 0,000 | 0 | 349 KiB |
| `/seja-cliente` | mobile | 100 | 0,752 | 0,752 | 0,000 | 0 | 168 KiB |
| `/seja-cliente` | desktop | 100 | 0,202 | 0,202 | 0,000 | 0 | 168 KiB |

LCP de `/` mobile: 1,728, 1,502, 1,727, 1,427 e 1,428 s. A Performance foi 100
nas 30 execuções, com uma exceção, `/seja-cliente` mobile execução 1 (99,
LCP 1,678 s). SEO, Acessibilidade e Boas práticas ficaram em 100 nas 60
execuções das duas séries. Execuções excluídas: nenhuma.

## Metas

- **RNF-03 do projeto** (Performance ≥ 91, LCP ≤ 2,5 s mobile e ≤ 1,0 s
  desktop, CLS ≤ 0,05, TBT ≤ 150 ms, transferência mobile ≤ 1.000 KiB):
  **atendidas nas três rotas e nos dois perfis, nas duas séries**.
- **Orçamento de LCP de laboratório do LF** (≤ 2,0 s):
  - Atendido em todas as linhas da série B.
  - Na série A, `/` mobile fica **28 ms acima** (2,028 s). Essa mediana vem de
    uma série em que duas execuções foram afetadas por CPU e uma por variação de
    simulação. Não repeti a série atrás de um número melhor. Ela fica
    registrada como está, e a decisão sobre esse ponto é do responsável.
- Uma série única não prova a causa da diferença em relação à Sprint 12
  (`/` mobile 1,659 s): a faixa de ruído deste laboratório é maior que o efeito
  esperado das mudanças.

## Elemento LCP e por que as mudanças não deveriam mexer nele

| Rota | Mobile | Desktop |
|---|---|---|
| `/` | imagem do hero (`img.home-hero__image`) | imagem do hero |
| `/projetos` | texto do hero (o insight de descoberta da imagem vem `notApplicable`) | capa do primeiro card (`img.project-card__cover`) |
| `/seja-cliente` | texto do hero | texto do hero |

Na imagem do hero de `/`, o tempo de resposta do servidor, o atraso de carga e
a duração da carga ficam entre 2 e 13 ms cada, e o atraso de render fica entre 53
e 61 ms nas execuções rápidas. O preload continua separado por `media`, com
`fetchpriority="high"`, e o AVIF mobile de 960 px tem 58 KiB, abaixo dos 150 KiB
do orçamento.

Estas são inferências a partir do código, não medidas isoladamente:

- A transição de rota não roda no primeiro carregamento, por isso não entra no
  LCP.
- Nos viewports do Lighthouse (412 e 1350 px), o container continua em 1220 px,
  porque o `76vw` só passa de 1220 px a partir de cerca de 1605 px. A fonte raiz
  só muda a partir de 1920 px, então nenhum dos dois altera o layout medido.
- O aviso do CNPJ fica abaixo da primeira dobra.

Não medido: em telas de 3840 px com DPR 1, a maior variante desktop do hero
(2496 px) é ampliada cerca de 1,5×. É uma questão de nitidez, não de LCP.

## Orçamento de bundle (`vite build`, `gzip -9`)

| Item | Medido | Limite | Sprint 13 |
|---|---|---|---|
| JS inicial (`index-*.js`) | 132,5 KiB (135.655 bytes) | 170 KiB | 135.602 bytes |
| CSS | 12,8 KiB (13.113 bytes) | 50 KiB | 13.109 bytes |
| Chunk `PartnershipScene` | 4,7 KiB (4.856 bytes) | 15 KiB | — |

## Movimento — transição de rota (laboratório, Playwright)

A transição tem duas fases:

1. A página antiga esmaece e sobe 12 px em 240 ms.
2. A nova entra de 24 px abaixo em 560 ms, com 60 ms de defasagem entre as três
   primeiras seções.

As duas fases usam `--ease-out` e animam só `opacity` e `transform`. No
`sprint-10.spec.ts`, a página antiga ficou invisível aos 98 ms e a nova chegou
ao repouso aos 884 ms, dentro do limite de 1 s. A rolagem ficou no topo e o foco
em `#conteudo`.

Com `prefers-reduced-motion`, a troca é instantânea, e a mudança da preferência
é seguida sem recarregar a página. O modal de projeto passou a ser renderizado
num portal em `document.body`, para que o `transform` das seções não desloque o
seu `position: fixed`.

O teste móvel "modal abre completo ≤ 1,5 s" mede cerca de 900 ms com um worker.
Com dois workers em paralelo, houve uma vez 1.817 ms.

## Dados de campo (RUM/CrUX)

Não há. O site não está publicado em produção. Os números acima são de
laboratório e não comprovam o p75 de campo.

## Limitações

- Laboratório local, sem GPU real e sem aparelho físico.
- Máquina com carga de outros programas durante as duas séries.
- A série B não reproduz a rede, o TLS nem o HTTP/2 de produção. Ela só mostra
  o efeito da compressão do WhiteNoise.
- Os relatórios brutos (60 JSON) estão arquivados fora do repositório, em
  `lh-2026-12-11.tar.gz`.
- Depois das duas séries, só mudou o texto do aviso do CNPJ (a mesma caixa, só
  com a frase reescrita, abaixo da primeira dobra de `/seja-cliente`). A
  série não foi repetida por causa disso; a revisão medida é a anterior a essa
  troca de texto.
