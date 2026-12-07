# Relatório de validação de performance — linha de base da home (Sprint 2)

**Data:** 2026-12-07 · **Rota:** `/` (home) · **Classificação: laboratório local** —
não é produção e não é dado de campo. Reavaliar a cada rota nova relevante
(`/projetos` na S3/S4, formulários na S5/S6) e na homologação (S8).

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
