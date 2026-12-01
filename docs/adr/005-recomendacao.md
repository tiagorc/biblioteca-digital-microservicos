# ADR 005 - Recomendacao inicial baseada em popularidade

## Contexto

O projeto precisa demonstrar recomendacoes sem depender de um pipeline avancado de Machine Learning.

## Decisao

Implementar um ranking inicial baseado na soma de avaliacoes e emprestimos, com cache Redis por usuario.

## Consequencias

A versao entrega uma recomendacao funcional e compreensivel. Um modelo colaborativo ou de similaridade pode ser agregado em versoes futuras.
