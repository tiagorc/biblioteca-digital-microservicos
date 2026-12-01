# ADR 001 - Adocao de microsservicos

## Contexto

O dominio possui responsabilidades diferentes: identidade, catalogo, emprestimos, engajamento, recomendacao, notificacao e relatórios.

## Decisao

Adotar microsservicos independentes para demonstrar a separacao de dominios e permitir o deploy separado.

## Consequencias

As equipes podem evoluir tecnologias e implantar servicos independentemente. Existe maior complexidade operacional e necessidade de observabilidade e mensageria.
