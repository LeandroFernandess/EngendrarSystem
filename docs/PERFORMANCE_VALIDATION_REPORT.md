# Relatório de validação de performance — linhas de base (Sprint 2, 4 e 7)

**Data:** 2026-12-07 · **Rotas:** `/`, `/projetos`, `/contato`,
`/seja-cliente` (série consolidada da Sprint 7) · **Classificação: laboratório
local** — não é produção e não é dado de campo. Reavaliar na homologação
(S8) e no go-live (S9).

## Condições da medição

| Item | Valor |
|---|---|
| Ferramenta | Lighthouse **13.7.0** (via `npx lighthouse`) |
| Navegador | Google Chrome 156.0.8078.48 (`--headless=new`), macOS 27.2.1 arm64 |
| Servidor | Django `runserver` em container Docker (imagem `python:3.15-slim`), `VITE_DEV_MODE=False`, bundle Vite de produção servido por WhiteNoise (`docker-compose.e2e.yml`) |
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

**Árvore medida:** HEAD `5dc079b` + alterações não commitadas do redesign
(marca oficial, tipografia slab do sistema, seções da home reestruturadas,
faixa de 3 projetos na seção de serviços, animações em resposta a ações).
Mesmo comando/ambiente das seções anteriores (Lighthouse 13.7.0, Chrome
156, Docker `VITE_DEV_MODE=False`). Cada série verificou o modo do container
antes e depois (um container recriado em modo dev por outro processo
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
  código (deriva de ambiente; uma stack Swarm local passou a rodar na mesma
  máquina após a baseline). Cadeia crítica: HTML → JS (servido **sem
  compressão** pelo `runserver` local, ~315 KB; produção usa WhiteNoise
  comprimido) → `GET /api/projects/` → render da capa. Hipóteses a testar em
  experimento pareado: `preload` de `/api/projects/` no shell de
  `/projetos`; medir com estáticos comprimidos (homologação, S8 Fase 2).
- Gate RNF-03 para `/projetos` mobile: **não atendido** no laboratório local;
  manter bloqueado até a medição em homologação ou exceção aprovada.

# Revisão do front-end — 2026-12-08 (laboratório local)

Hero com montagem isométrica em SVG inline (sem foto e sem preload),
textos ligados à rolagem, WhatsApp em dock sticky, formulário com UF/cidade
do IBGE via proxy. Mesmo ambiente e protocolo (Lighthouse 13.7.0, Chrome
156, Docker `VITE_DEV_MODE=False`, modo verificado antes/depois de cada
série). Bundle (gzip): JS inicial 104,0 KiB ≤ 170; CSS 10,2 KiB ≤ 50.

| Rota | Perfil | Performance | LCP (s) | CLS | TBT (ms) | A11y | SEO | BP | Elemento LCP |
|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 100 | 1,057 | 0,002 | 0 | 100 | 100 | 100 | texto da pílula da montagem |
| `/` | desktop | 100 | 0,285 | 0 | 0 | 100 | 100 | 100 | texto da pílula da montagem |
| `/seja-cliente` | mobile | 100 | 1,056 | 0 | 0 | 100 | 100 | 100 | lede do cabeçalho |

Medianas de 5 execuções válidas; nenhuma excluída. `/projetos` não foi
re-medido nesta rodada (o carregamento inicial não mudou; o modal só carrega
o GLB ao abrir). Permanece a pendência de `/projetos` mobile (seção anterior).
