# ADR 003 - RabbitMQ para eventos

## Contexto

Operacoes como notificacao e relatórios nao precisam bloquear o emprestimo ou a avaliacao.

## Decisao

Utilizar RabbitMQ como broker inicial por ser simples de operar em Docker Compose.

## Consequencias

A arquitetura ganha desacoplamento temporal e filas duraveis. O projeto pode substituir ou complementar o broker quando houver requisitos maiores de escala ou replay.
