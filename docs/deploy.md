# Deploy

O site não usa banco de dados nem guarda arquivos enviados.

## O que um servidor precisa

O app é um Django 6.1 sem estado: não grava nada, então qualquer hospedagem
Python serve.

1. Python 3.15 e `pip install -r requirements.txt`.
2. Build do front: `npm --prefix frontend ci && npm --prefix frontend run build`.
3. `python manage.py collectstatic --noinput` (WhiteNoise serve os estáticos,
   inclusive as imagens e os modelos 3D dos projetos, com cache imutável).
4. Variáveis de ambiente de produção ([`env-vars.md`](env-vars.md)): no mínimo
   `DEBUG=False`, `SECRET_KEY`, `ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`,
   `SITE_URL`, o e-mail de entrega real, `IP_HASH_SALT` e `WHATSAPP_NUMBER`.
5. Processo: `gunicorn core.wsgi:application --bind 0.0.0.0:8000 --workers 2
   --threads 2 --worker-class gthread`.
6. HTTPS na frente do app (proxy ou plataforma). Com o TLS terminado no proxy,
   `USE_PROXY_SSL_HEADER=True`, `SECURE_SSL_REDIRECT=True`, HSTS e
   `CSRF_COOKIE_SECURE=True`.

Verificação: `curl -fsS https://<domínio>/health/` responde `{"status": "ok"}`.

Pontos de atenção:

- **Leads só por e-mail.** O site não guarda o formulário: o e-mail é o único
  registro. Em produção o `EMAIL_BACKEND` tem que ser o SMTP e a entrega
  precisa ser conferida com `python manage.py send_test_email <endereço>`.
  Se o provedor falhar, o visitante recebe 503 e pode tentar de novo.
- **Limite de requisições por processo.** Os contadores ficam na memória de
  cada processo (`LocMemCache`): com 2 workers, o limite efetivo dobra.
- **IP do cliente.** O limite usa o último valor de `X-Forwarded-For`. Sem um
  proxy que acrescente esse cabeçalho, o valor é controlado pelo cliente.
- **Corpo das requisições.** O Django recusa corpos acima de 16 KiB nas APIs
  de escrita; o limite na borda depende da hospedagem.

## Demonstração pública (Vercel)

Link para mostrar a interface: `https://engendrar-demo.vercel.app`. É um
retrato estático do site local, na pasta `demo/`, que o projeto
`engendrar-demo` da Vercel usa como **Root Directory** e publica a cada push
em `main`.

Fluxo de atualização:

1. Gerar o front e copiar os estáticos: `npm --prefix frontend run build` e
   `.venv/bin/python manage.py collectstatic --noinput`.
2. Subir o Django em modo de produção (sem a página de depuração e sem o
   Vite de desenvolvimento):
   `DEBUG=False VITE_DEV_MODE=False SITE_URL=http://localhost:8000 .venv/bin/python manage.py runserver 8000`.
   O script recusa uma origem com `DEBUG=True` ou `VITE_DEV_MODE=True` antes de
   apagar o `demo/` atual: com `DEBUG=True`, o `404.html` sairia com a página
   técnica do Django, que lista todas as rotas. Também para se alguma página ainda
   apontar para `localhost`, o que acontece quando o `SITE_URL` não é o endereço
   passado em `--source`.
3. Gerar o retrato: `python scripts/build_demo_snapshot.py --origin
   https://engendrar-demo.vercel.app` (cria `demo/`: HTML de cada rota, JSON da
   API, arquivos dos projetos, arquivos do build atual e três funções).
4. `git add demo scripts && git commit && git push`. A Vercel publica sozinha.

O que a demo não faz: o formulário de `/seja-cliente` não envia nada (a
resposta diz isso) e todas as páginas têm `noindex`. Se o front mudar e
`demo/` não for regenerado, a demo fica desatualizada.
