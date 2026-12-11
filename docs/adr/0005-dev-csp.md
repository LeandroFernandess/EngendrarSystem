# ADR-0005 — CSP no modo de desenvolvimento: console limpo sem afrouxar a política

**Data:** 2026-12-09 · **Status:** Aceito
**Escopo:** Sprint 11, RNF-05 (console limpo), D-18, R-19
**Fontes:** documentação do Vite (`html.cspNonce`, `<meta property="csp-nonce">`,
consultada via Context7 em 2026-12-09); `core/settings.py`;
`pages/templatetags/vite.py`

## Contexto

O responsável relatou "vários erros no console" ao rodar o projeto. A medição
no navegador mostrou cerca de 80 violações da CSP (em `Report-Only`) por
carregamento, todas no modo de desenvolvimento (`DEBUG=True` e
`VITE_DEV_MODE=True`). No build de produção o console já estava limpo (o E2E
`csp-validation.spec.ts` da S10 não registrava violações).

O servidor do Vite quebra a política de produção (`default-src 'self'`) de
quatro formas:

| O que o Vite faz | Diretiva violada |
|---|---|
| Serve `@vite/client`, `main.tsx`, os módulos e as dependências de `http://localhost:5173` | `script-src` |
| Abre o websocket do HMR em `ws://localhost:5173` | `connect-src` |
| O shell do Django instala o preâmbulo do React Refresh num `<script type="module">` inline | `script-src` (o `nonce` já ia no `<script>`, mas a política não aceitava nonce) |
| Cada CSS importado vira um `<style>` injetado pelo cliente do Vite | `style-src` |

As mensagens de `api.whatsapp.com` (manifesto 404 e protocolo `whatsapp://`) e
os avisos de `Permissions-Policy` vistos no console vêm do site do WhatsApp,
depois do redirecionamento, não da aplicação.

## Decisão

1. **Uma função pura monta a política** (`build_csp_policy` em
   `core/settings.py`). Sem argumento, devolve a política de produção, a mesma
   de sempre. Com a URL do servidor do Vite, acrescenta:
   - a origem do Vite em `script-src`, `style-src`, `img-src`, `font-src` e
     `connect-src`;
   - o websocket correspondente (`ws://` ou `wss://`) em `connect-src`;
   - o nonce da requisição (`CSP.NONCE` do Django 6) em `script-src` e
     `style-src`.
2. **Só no desenvolvimento.** A URL só é passada com `DEBUG=True` **e**
   `VITE_DEV_MODE=True`, as mesmas duas condições que fazem o `vite_assets`
   emitir os scripts do servidor do Vite. Em qualquer outro caso a política é
   idêntica à de produção.
3. **O nonce chega ao Vite.** O Vite lê `<meta property="csp-nonce" nonce="…">`
   e aplica o nonce aos `<style>` que injeta. O `vite_assets` emite essa meta,
   no modo de desenvolvimento, junto com o preâmbulo.
4. **`'unsafe-inline'` nunca entra**, nem em `script-src` nem em `style-src`.

## Alternativas

| Opção | Por que não |
|---|---|
| Desligar a CSP em desenvolvimento (`CSP_MODE=off`) | Esconde as violações que só apareceriam em produção; o desenvolvimento deixa de exercitar a política |
| `'unsafe-inline'` em `script-src` e `style-src` no desenvolvimento | Anularia justamente o que a CSP protege e deixaria passar código inline novo sem aviso |
| Ignorar as mensagens | O responsável pediu o console limpo; um console cheio de ruído esconde erros de verdade |
| Servir o Vite pela mesma origem (proxy no Django) | Mudaria a arquitetura de desenvolvimento (D-02) para resolver um problema de política |

## Consequências

- O console do modo de desenvolvimento mostra só a mensagem informativa do
  próprio React DevTools. Medido em 2026-12-09: zero erro, zero aviso e zero
  `securitypolicyviolation` ao percorrer as cinco rotas, abrir o modal de
  projeto e trocar de aba.
- A política de produção não muda. Testes Django garantem isso
  (`base/tests/test_settings.py`): sem a URL do Vite não há origem do Vite,
  websocket, nonce nem `'unsafe-inline'`, e, fora do ambiente de
  desenvolvimento, a política efetiva é igual à de produção.
- O desenvolvimento passa a mostrar uma violação nova assim que alguém
  introduzir um `style` inline ou um script inline, como a produção mostraria.
- **Limite conhecido:** mensagens do driver de GL do Chromium (por exemplo
  "GPU stall due to ReadPixels", em navegadores headless com renderização por
  software) não vêm da aplicação e são ignoradas pelo E2E de console limpo.

## Verificação

`base/tests/test_settings.py` (política), `pages/tests/test_vite.py` (meta do
nonce), `e2e/sprint-11.spec.ts` ("console limpo") e `e2e/csp-validation.spec.ts`.
