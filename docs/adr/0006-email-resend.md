# ADR-0006 — E-mail dos leads e dos contatos pela Resend (SMTP)

**Data:** 2026-12-10 · **Status:** Aceito; a entrega real depende da verificação
do domínio (ver "Verificação de entrega")
**Escopo:** Sprint 12, RF-11, RNF-05, RNF-13, D-20, DP-20, R-22
**Fontes:** documentação da Resend consultada em 2026-12-10 (SMTP em
`resend.com/docs/send-with-nodemailer-smtp`, guia de DNS da Hostinger em
`resend.com/docs/guides/dns/hostinger`, erro 403 do domínio de teste em
`resend.com/docs/knowledge-base/403-error-resend-dev-domain`);
`core/settings.py`; `base/mail.py`; `base/checks.py`

## Contexto

O responsável enviou o formulário e nenhum e-mail chegou, sem erro na tela. O
diagnóstico no container mostrou duas causas somadas:

1. O `.env` local usa `EMAIL_BACKEND=...console.EmailBackend`: o e-mail só é
   impresso no log do container. Esse backend "envia" sem erro, e
   `send_notification` gravava `notified_at`. O lead ficava como notificado e
   nunca era reenviado por `resend_pending_notifications`.
2. A `RESEND_API_KEY` criada no `.env` não era lida por nenhum código.

Além disso, `lead_recipients()` punha `EMAIL_HOST_USER` como primeiro
destinatário. Com a Resend o usuário SMTP é `resend`, que não é um endereço.

## Decisão

1. **A Resend entra pelo SMTP nativo do Django, sem dependência nova (D-20).**
   `build_email_settings` (`core/settings.py`, função pura como
   `build_csp_policy`) devolve os cinco `EMAIL_*`: com `RESEND_API_KEY`
   preenchida, `smtp.resend.com`, porta 587, STARTTLS, usuário `resend` e a
   chave como senha; sem ela, os valores do ambiente (Gmail, D-08). A chave é
   aparada (`strip`), porque colar com quebra de linha é um erro comum.
2. **O `EMAIL_BACKEND` continua explícito.** O `console` não envia, e isso é
   intencional no dia a dia. Em vez de trocar o backend por trás do
   responsável, o `python manage.py check` avisa:
   - `engendrar.W001`: chave preenchida com backend que não é SMTP;
   - `engendrar.W002`: chave preenchida com remetente `gmail.com`,
     `outlook.com`, `hotmail.com` ou `yahoo.com`, que a Resend não aceita.
3. **Backend que não entrega não carimba o lead.** `backend_delivers()`
   (`base/mail.py`) é falso para `console` e `dummy`. Nesses casos o e-mail
   ainda é entregue ao backend (o `console` imprime, útil para depurar), mas
   `notified_at` continua vazio e o log de aviso traz só o `pk` e o nome do
   backend, sem dados pessoais. Ao ligar o SMTP, `resend_pending_notifications`
   entrega o que ficou pendente. O comando agora sai com código 1 enquanto o
   backend não entrega, o que é o comportamento certo para um cron.
4. **`EMAIL_HOST_USER` só é destinatário quando tem `@`.**
5. **`python manage.py send_test_email <destinatário>`** envia um e-mail de
   teste pelo backend configurado, mostra o backend, o host e o remetente e, em
   falha, sai com código ≠ 0 mostrando o erro do provedor. A chave e a senha
   são mascaradas na mensagem de erro mesmo que o provedor as repita, e nunca
   vão para a saída nem para o log (testado com um servidor SMTP de teste que
   responde 550).
6. **Destinatário e remetente (DP-20):** único destinatário
   `contato.engendrar@gmail.com`; remetente
   `Engendrar Soluções Mecânicas <nao-responda@engendrar.ind.br>`. O
   `onboarding@resend.dev` foi descartado: só entrega para o e-mail da conta da
   Resend e responde 403 para os demais.

## Registros DNS (zona da Hostinger)

Adicionar `engendrar.ind.br` em `resend.com/domains` e criar os registros que o
painel mostrar. O guia da Resend para a Hostinger pede o **nome sem o domínio**:

| Tipo | Nome | Valor |
|---|---|---|
| MX | `send` | o que o painel mostrar (prioridade 10) |
| TXT (SPF) | `send` | `v=spf1 include:amazonses.com ~all` (conferir no painel) |
| TXT (DKIM) | `resend._domainkey` | a chave `p=...` do painel |
| TXT (DMARC) | `_dmarc` | `v=DMARC1; p=none;` |

Os registros ficam no subdomínio `send` e em `resend._domainkey`, então
nenhum MX da raiz (caixa de e-mail, se vier a existir) é tocado. Os valores
exatos vêm do painel da Resend; os da tabela são o formato esperado.

**Quando endurecer o DMARC:** `p=none` só observa. Depois de 2 a 4 semanas de
e-mails reais com `spf=pass` e `dkim=pass` nos cabeçalhos, sem relatório de
falha legítima, subir para `p=quarantine` e, mais tarde, `p=reject`. Antes do
go-live (S9) o `p=quarantine` deve estar ativo.

## Verificação de entrega

**Pendente, depende de quem tem acesso à Hostinger e à Resend.** O que já está
verificado sem o domínio: a montagem das configurações, o `check`, o
`send_test_email` contra um SMTP de teste, o não carimbo do `notified_at` e o
reenvio (suíte Django). Ainda falta, com o domínio no status "Verified":

- [ ] `.env` local com `EMAIL_BACKEND` SMTP, `DEFAULT_FROM_EMAIL` e
  `NOTIFICATION_RECIPIENTS` acima, container recriado;
- [ ] `send_test_email contato.engendrar@gmail.com`;
- [ ] um lead e um contato reais em `localhost`, chegando em ≤ 2 min, fora do
  spam, com "Delivered" no painel da Resend e `spf=pass`, `dkim=pass` e
  `dmarc=pass` em `Authentication-Results`;
- [ ] `resend_pending_notifications` para o lead que ficou pendente.

Registrar aqui o resultado (data, horário de envio e de chegada, cabeçalhos).

## Consequências

- Nenhum segredo no repositório: `RESEND_API_KEY` vazia em `.env.example`,
  documentada em `docs/env-vars.md`, lida do `.env` montado no Swarm (fora do
  `docker-stack.yml` e do `docker service inspect`).
- A troca de provedor continua só por variáveis de ambiente.
- Um `.env` com `console` e a chave preenchida continua válido, mas agora
  barulhento (`check`) e sem perder leads (pendentes até o SMTP ligar).
