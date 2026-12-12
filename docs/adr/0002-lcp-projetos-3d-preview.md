# ADR-0002 — LCP de `/projetos` com previews 3D automáticos: diagnóstico e correção

**Data:** 2026-12-07 · **Status:** Aceito (sem exceção ativa — metas atendidas)
**Escopo:** rota `/projetos`, RNF-03 (LCP/CLS) × RF-03 (preview 3D por viewport)
**Fonte:** `docs/PERFORMANCE_VALIDATION_REPORT.md` (séries da Sprint 4)

## Problema encontrado (iteração da Sprint 4)

Com o porte fiel do comportamento do portfólio (RF-03: o preview 3D substitui
a capa quando o card entra na viewport — `rootMargin` 160 px, concorrência 2),
a primeira série de medições da rota apresentou:

- LCP mobile 4,36 s (meta ≤ 2,5 s) e desktop com alta variância (0,83 s a
  9,0 s na mesma série, mediana 1,89 s > 1,0 s);
- CLS 0,12 em algumas execuções;
- Performance mobile 80 (< 91).

Nesta iteração chegou a ser redigida uma exceção temporária para o LCP
desktop; as correções abaixo a tornaram desnecessária e ela foi retirada.

## Diagnóstico (evidências)

1. **Capa do card com `loading="lazy"`** — atraso de descoberta do elemento
   LCP (a capa do primeiro card é o candidato a LCP acima da dobra).
2. **Troca "Carregando projetos…" → grade** deslocava o rodapé (CLS 0,12).
3. **GLBs competindo por banda com o LCP**: os modelos (até ~18 MB) entravam
   junto com a capa no gargalo simulado 4G.
4. **Risco de o canvas virar o elemento LCP** (hipótese levantada quando o
   LCP variava com os tamanhos dos GLBs — 0,83 s / 1,89 s / 9,0 s na mesma
   série, com FCP constante de 245–485 ms e capa pré-carregada de 30 KiB).
   Com as correções, o LCP estabilizou em ~0,83 s desktop / 1,50 s mobile:
   a capa pré-carregada vence a corrida antes de qualquer canvas.
   Classificação: `Derived` (o audit de nó do LCP não está disponível no
   Lighthouse 13.7).

## Correções aplicadas (mantidas)

1. **Preload da capa do primeiro projeto publicado no HTML do shell** de
   `/projetos` (D-13: o shell lê o catálogo estático) — descoberta do LCP antes
   da cadeia JS → API.
2. **Capa do primeiro card com `loading="eager"` + `fetchpriority="high"`**
   (primeiro card é o LCP candidato; cards abaixo da dobra continuam lazy).
3. **Reserva de altura no estado de carregamento** da grade — a troca
   loading → grade não desloca o rodapé (CLS 0).
4. **Hold dos GLBs por timeout determinístico de 2,5 s** no
   `ProjectPreviewLoader` — os modelos não disputam banda com o LCP. A
   concorrência ≤ 2 e o rootMargin 160 px de RF-03 continuam valendo.

**Ajuste da Sprint 7 (causa raiz do mecanismo):** a versão original do
hold usava `requestIdleCallback` com fallback de 2,5 s — mas o main thread
fica ocioso ~0,3 s após o render, então os GLBs partiam quase
imediatamente e o canvas do primeiro preview voltava a vencer a corrida do
LCP (série da S7: `/projetos` desktop 92, LCP mediana 1,791 s em 3 de 5
execuções, FCP 245 ms constante). O hold passou a ser `setTimeout(2500)`
fixo, determinístico: os GLBs partem depois do LCP da capa em qualquer
execução. Série final da S7: `/projetos` **100/100** (LCP 0,569 s
desktop / 1,582 s mobile — melhor que a base). A lição: um fallback de
tempo não reforça um idle callback; idle dispara cedo quando há CPU
sobra — exatamente quando a corrida do LCP acontece.
5. **Acessibilidade 100 em `/projetos`**: título do card corrigido para
   `h2` (hierarquia h1 → h2) e texto visível da marca ajustado para ser
   substring do `aria-label` (label-content-name-mismatch).

## Resultado medido (série final, 5 × 2 perfis)

- `/projetos` mobile: Performance **99**, LCP **1,504 s** (≤ 2,5 s ✓),
  CLS 0, A11y 100, Boas práticas 100.
- `/projetos` desktop: Performance **99**, LCP **0,835 s** (≤ 1,0 s ✓),
  CLS 0, A11y 100, Boas práticas 100.
- `/` re-medida após as mudanças no header: Performance 100/100, LCP
  1,211 s / 0,371 s, A11y 100.
- Séries completas: `docs/PERFORMANCE_VALIDATION_REPORT.md`.

## Decisão

**Nenhuma exceção permanece ativa**: Performance (≥ 91), LCP (≤ 2,5 s mobile,
≤ 1,0 s desktop) e CLS (≤ 0,05) foram atendidos em `/projetos` com o
comportamento aprovado de RF-03. O histórico da iteração fica registrado
nesta ADR como referência para as reavaliações de S7/S8/S9.

**Nota sobre o orçamento de transferência:** o orçamento de 1.000 KiB
(RNF-03) cobre o carregamento inicial ("Three.js, loaders e GLB fora do
carregamento inicial"). Em `/projetos`, os GLBs entram conforme a viewport
(21 MB mobile / 50 MB desktop com o scroll do Lighthouse) — comportamento
aprovado de RF-03, monitorado pelo E2E de concorrência ≤ 2. A mitigação de
R-03 (simplificação de malha dos 2 maiores modelos, "fase 2 da estratégia
GLB") continua recomendada para reduzir esses volumes.

**Gatilho de reavaliação:** qualquer mudança no comportamento de
carregamento dos previews, nos modelos GLB, ou as medições de homologação
(S8) e go-live (S9).
