# ADR-0007 — Nível de endereço no formulário de lead: só UF e cidade

**Data:** 2026-12-10 · **Status:** Aceito
**Escopo:** Sprint 13, RF-10, RNF-15, DP-21, seção 0.4 e seção 9 do PRD
**Fontes:** sondagem das APIs em 2026-12-10 (resultados abaixo);
`leads/localities.py`; manual da API Busca CEP em
`correios.com.br/atendimento/developers/manuais/manual-api-busca-cep`

## Contexto

O responsável pediu para verificar até que nível de endereço (bairro, rua,
número) a API do governo chega a partir de UF e cidade, para o formulário
"Seja um cliente". Hoje o formulário coleta só UF e cidade, e o proxy
`/api/localidades/` usa a API de Localidades do IBGE.

## Pesquisa

| Fonte | Nível que alcança | Acesso | Observações |
|---|---|---|---|
| **API de Localidades do IBGE** (`servicodados.ibge.gov.br/api/v1/localidades`) | Regiões, UFs, mesorregiões, microrregiões, regiões intermediárias e imediatas, municípios, **distritos e subdistritos**. Nada abaixo disso | API pública, sem chave | Subdistrito é divisão administrativa, não bairro, e só existe em parte dos municípios. Contagem tem 2 distritos e 30 subdistritos ("Riacho", "Eldorado", "Cidade Industrial"…); Belo Horizonte usa as regionais; Cataguases tem 6 distritos e nenhum subdistrito |
| **API de Malhas v3** do IBGE | Não aceita divisão intramunicipal | API pública | `?intrarregiao=subdistrito` → 400 |
| **Malha de bairros do Censo 2022** (IBGE) | Bairros oficiais, cerca de 17,5 mil, só nos municípios que os têm | **Arquivo para download** (shp/gpkg), sem API | Próxima atualização no Censo de 2030 |
| **CNEFE 2022** (IBGE) | Logradouro, número, CEP, localidade e coordenadas | **Arquivo para download** (CSV por município), sem API | Contagem: 317 mil endereços, 7,7 MB compactado e 52 MB em CSV; São Paulo: 186 MB compactado |
| **API Busca CEP** dos Correios | CEP → logradouro, bairro, cidade, UF | Só com contrato comercial que inclua o serviço 86738 | Custo e contrato |
| **ViaCEP** e **BrasilAPI** (não governamentais) | CEP → logradouro, bairro, cidade, UF e código IBGE. A ViaCEP faz a busca inversa (UF, cidade e parte do logradouro → CEPs) | Gratuitas, sem chave | Sem garantia de disponibilidade; terceiro recebe o dado digitado |

Sondagens de 2026-12-10:

- `GET …/municipios/3118601/bairros` → 404;
- `GET …/municipios/3118601/subdistritos` → 200 (30 itens);
- `GET …/municipios/3115300/subdistritos` → `[]`;
- `GET api/v3/malhas/municipios/3118601?intrarregiao=subdistrito` → 400 ("o
  parâmetro intrarregiao NÃO aceita valores");
- `GET viacep.com.br/ws/32010000/json/` → "Avenida João César de Oliveira",
  bairro "Eldorado".

**Conclusão:** nenhuma API oficial e gratuita, sem contrato, devolve bairro ou
logradouro a partir de UF e cidade. O que existe como dado oficial são
arquivos grandes, sem consulta; o que consulta por API é um serviço de
terceiro (ViaCEP, BrasilAPI) ou depende de contrato (Correios).

## Opções (DP-21)

- **(a)** manter só UF e cidade;
- **(b)** CEP opcional que preenche logradouro e bairro pela ViaCEP ou pela
  BrasilAPI, por proxy na mesma origem como o IBGE (fallback em texto livre);
- **(c)** API Busca CEP dos Correios, com contrato comercial;
- **(d)** importar para o banco a malha de bairros e o CNEFE do Censo 2022.

## Decisão

**(a), decidida pelo responsável em 2026-12-10.** O formulário continua com UF
e cidade. Nenhum campo, endpoint ou dependência de endereço (bairro,
logradouro, número, CEP) é adicionado.

Motivos:

1. O CNPJ já identifica a empresa, e o local da obra ou da entrega é combinado
   no retorno comercial.
2. **Minimização (seção 9):** o formulário coleta só os campos da tabela de
   RF-10. Endereço exigiria rever a base legal, a política de privacidade e o
   prazo de retenção (DP-14).
3. (b) cria dependência de terceiro sem garantia de disponibilidade e exige
   abrir a CSP e a política de privacidade para um novo operador de dados;
   (c) exige contrato; (d) importa dezenas de MB por município, que só mudam
   no próximo Censo.

## Consequências

- `leads/localities.py` documenta o limite da API (termina em distrito e
  subdistrito) e aponta para este ADR.
- A Sprint 13 conferiu no diff que nenhum campo, endpoint ou dependência de
  endereço entrou.
- **Reabrir:** se o responsável rever DP-21 para (b), (c) ou (d), a mudança
  ganha uma sprint própria, que revê RF-10, a seção 9, a política de
  privacidade (`docs/politica-de-privacidade.md`) e a CSP (`connect-src`
  continuaria `'self'` com proxy). Recomendação para esse caso: (b), com CEP
  opcional.
