# ADR 002 - Bancos PostgreSQL por dominio

## Contexto

Os dados possuem relacoes transacionais e precisam ser preservados com consistencia.

## Decisao

Utilizar PostgreSQL 16 como banco principal de cada servico, seguindo Database-per-Service.

## Consequencias

Evita acoplamento de schemas, mas elimina joins entre dominios. Dados combinados devem ser obtidos por APIs ou read models.
