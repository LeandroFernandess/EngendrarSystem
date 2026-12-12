# ADR-0004 — Imagem de fundo do hero da home: variantes, preload e LCP

**Data:** 2026-12-09 · **Status:** Aceito, com a licença da foto pendente (DP-18)
**Escopo:** Sprint 10, RF-02 (hero com foto), RNF-03 (LCP, INP, CLS), D-17
**Fontes:** `docs/PERFORMANCE_VALIDATION_REPORT.md` (série da Sprint 10),
`docs/ACCESSIBILITY_REPORT.md` (contraste); skill `lf-web-performance`

## Contexto

O responsável forneceu `imagem.jpeg` (hoje em `assets/source/hero-photo.jpeg`, 2496×1664 px, 1,9 MB: um desenho técnico
cotado com lapiseira e régua, fundo escuro à esquerda) para ser o fundo do hero
de "Início", com o texto atual por cima, mantendo LCP, INP e CLS.

## Decisão

1. **O original fica fora do Git** (`/assets/source/` está no `.gitignore`). O
   script `scripts/build_hero_images.py` (Pillow) gera as variantes e o
   `manifest.json`; só elas são versionadas, em `pages/static/pages/hero/`.
2. **Direção de arte, dois recortes:**
   - desktop: o quadro inteiro, 3:2, em 1280, 1920 e 2496 px;
   - mobile (até 640 px): recorte retrato 4:5 centrado no desenho (60% da
     largura do original), em 480, 720 e 960 px.
3. **AVIF com WebP de reserva**, com a qualidade mais alta que cabe no limite
   de peso (começa em AVIF 60 e WebP 80 e desce de 4 em 4; falha se nem a
   qualidade 30 couber). Todas as variantes couberam na primeira tentativa:

   | Recorte | Largura | AVIF | WebP |
   |---|---|---|---|
   | desktop | 1280 | 41,1 KiB | 54,5 KiB |
   | desktop | 1920 | 73,0 KiB | 100,3 KiB |
   | desktop | 2496 | 106,3 KiB | 148,7 KiB |
   | mobile | 480 | 20,4 KiB | 26,7 KiB |
   | mobile | 720 | 38,0 KiB | 52,2 KiB |
   | mobile | 960 | 57,4 KiB | 80,3 KiB |

   Limites do RF-02: 150 KiB por variante e 70 KiB para a mobile de 720 px.
   Um teste Django lê o manifesto e confere cada arquivo.
4. **O shell do Django é dono dos preloads (D-02, D-13).** Só em `/`, emite um
   `<link rel="preload" as="image" type="image/avif" imagesrcset imagesizes
   media fetchpriority="high">` por recorte (`max-width: 640px` e
   `min-width: 641px`) e um `<script type="application/json" id="hero-images">`
   com os mesmos `srcset`. O React monta o `<picture>` a partir desse JSON, então
   a URL do preload e a do `<img>` são idênticas e a imagem é baixada uma vez.
   O preload é só em AVIF: navegadores sem AVIF o ignoram (`type`) e usam o WebP
   da `<picture>`. As URLs passam por `{% static %}`; se o manifesto do WhiteNoise
   não conhecer o arquivo, cai para o caminho simples em vez de dar erro 500.
5. **`<img>` real, não `background-image`:** o navegador descobre o candidato a
   LCP no HTML, com `fetchpriority="high"`, `decoding="async"`, `width`/`height`
   e sem `loading="lazy"`. `alt=""`: a foto é decorativa e o texto do hero leva
   a mensagem.
6. **Legibilidade:** degradê de `ink-900` por cima (`color-mix` dos tokens): de
   baixo para cima até 1023 px e da esquerda para a direita a partir de 1024 px.
   O contraste foi medido no pior pixel de cada texto em 360, 768, 1280 e
   1920 px (6,6:1 a 15,7:1; ver o relatório de acessibilidade).
7. **Estabilidade:** o hero reserva a altura com `min-height` em `svh`, então a
   chegada da imagem não desloca nada; a imagem nunca é animada.

## Resultados

Lighthouse (cinco execuções por rota e perfil, laboratório local): LCP de `/`
1,657 s no mobile e 0,408 s no desktop, CLS 0, TBT 0, Performance 100. O
elemento LCP é o `<img>` do hero (insight do Lighthouse e `PerformanceObserver`
no E2E). O LCP é maior que o da linha de base (1,057 s mobile e 0,285 s desktop,
quando o LCP era o texto da montagem), porque agora é uma imagem, mas continua
dentro das metas; o plano de contingência de R-15 não foi acionado.

## Licença da foto (DP-18)

A origem e a licença de `assets/source/hero-photo.jpeg` **não estão registradas**. O arquivo
parece uma foto de banco de imagens. Antes do go-live (R-18), o responsável deve
registrar aqui a origem e a licença de uso comercial, ou trocar a foto: basta
rodar o script com o novo original.

- Origem: _a preencher_
- Licença: _a preencher_
- Data da confirmação: _a preencher_

## Alternativas

| Opção | Por que não |
|---|---|
| `background-image` em CSS | O navegador só descobre a imagem depois do CSS, sem `fetchpriority`, atrasando o LCP |
| Importar as imagens pelo Vite | A URL com hash do Vite não é conhecida pelo shell do Django, que precisa dela no preload |
| Servir o JPEG original | 1,9 MB contra o orçamento de 150 KiB |
| Uma só imagem para mobile e desktop | O recorte 3:2 deixa o desenho pequeno no celular; o retrato 4:5 corta o que importa e pesa menos |

## Atualização de 2026-12-11 — nova foto

O responsável trocou o original em `assets/source/hero-photo.jpeg` por uma foto
nova, com o mesmo tema e a mesma composição: desenho técnico cotado, lapiseira
e régua, fundo escuro à esquerda. Ela tem **1536×1024 px** (3:2), menor que a
anterior (2496×1664 px).

O script passou a **não ampliar a foto**. Toda largura maior que o recorte é
trocada pela própria largura do recorte (`output_widths`). O desktop agora sai
em 1280 e 1536 px, e o mobile (4:5, 819×1024) em 480, 720 e 819 px. A imagem de
reserva, para navegadores sem `<picture>`, deixou de ser o arquivo fixo
`hero-desktop-1920.webp`: agora é a maior variante WebP de até 1920 px que
estiver no manifesto (`pages/hero.py`). O recorte mobile continua centrado em
60% da largura, que enquadra o desenho da foto nova.

| Recorte | Largura | AVIF | WebP |
|---|---|---|---|
| desktop | 1280 | 43,9 KiB | 59,3 KiB |
| desktop | 1536 | 56,7 KiB | 77,3 KiB |
| mobile | 480 | 22,8 KiB | 29,6 KiB |
| mobile | 720 | 40,6 KiB | 55,7 KiB |
| mobile | 819 | 49,7 KiB | 67,3 KiB |

Todas as variantes couberam na primeira qualidade. A troca tem um custo: em
telas a partir de ~1600 px de largura, ou com DPR 2 a partir de ~800 px, o
navegador amplia a variante de 1536 px, e a foto fica menos nítida que a
anterior. Isso só se resolve com um original maior (de preferência ≥ 2560 px de
largura); basta rodar o script de novo com ele. A licença da foto nova também
precisa ser registrada (DP-18, seção abaixo).
