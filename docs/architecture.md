# Arquitetura do Sistema de Biblioteca Digital

## Visao geral

O sistema usa microsservicos independentes expostos por um API Gateway. Os servicos transacionais possuem bancos PostgreSQL separados e nao consultam diretamente os bancos dos outros dominios.

## Diagramas

### Componentes

```mermaid
flowchart LR
  User["Leitor / Bibliotecario"] --> Web["Interface Web"]
  Web --> Gateway["API Gateway"]

  subgraph Services["Microsservicos"]
    Identity["Identity Service"]
    Catalog["Catalog Service"]
    Lending["Lending Service"]
    Engagement["Engagement Service"]
    Recommendation["Recommendation Service"]
    Notification["Notification Service"]
    Reporting["Reporting Service"]
  end

  Gateway --> Identity
  Gateway --> Catalog
  Gateway --> Lending
  Gateway --> Engagement
  Gateway --> Recommendation
  Gateway --> Reporting

  Identity --> IdentityDB[("Identity DB")]
  Catalog --> CatalogDB[("Catalog DB")]
  Lending --> LendingDB[("Lending DB")]
  Engagement --> EngagementDB[("Engagement DB")]
  Reporting --> ReportingDB[("Reporting DB")]
  Recommendation --> Redis[("Redis")]

  ObjectStore[("MinIO - previsto para arquivos")]

  Catalog --> Rabbit["RabbitMQ"]
  Lending --> Rabbit
  Engagement --> Rabbit
  Rabbit --> Recommendation
  Rabbit --> Notification
  Rabbit --> Reporting
```

### Fluxo de emprestimo

```mermaid
sequenceDiagram
  participant User as Usuario
  participant Gateway as API Gateway
  participant Lending as Lending
  participant DB as PostgreSQL Lending
  participant Broker as RabbitMQ
  participant Notification as Notification
  participant Reporting as Reporting

  User->>Gateway: POST /api/lending/loans
  Gateway->>Lending: Encaminhar requisicao
  Lending->>DB: Inserir emprestimo
  DB-->>Lending: Emprestimo criado
  Lending->>Broker: lending.loan.created
  Broker-->>Notification: Consumir evento
  Broker-->>Reporting: Consumir evento
  Lending-->>Gateway: 201 Created
  Gateway-->>User: Emprestimo
```

### Implantacao local

```mermaid
flowchart TB
  Compose["Docker Compose"]

  Compose --> App["Gateway e microsservicos"]
  Compose --> PGIdentity["PostgreSQL Identity"]
  Compose --> PGCatalog["PostgreSQL Catalog"]
  Compose --> PGLending["PostgreSQL Lending"]
  Compose --> PGEngagement["PostgreSQL Engagement"]
  Compose --> PGReporting["PostgreSQL Reporting"]
  Compose --> Queue["RabbitMQ"]
  Compose --> Cache["Redis"]
  Compose --> Files["MinIO"]
```

## Responsabilidades

- Identity: usuarios, login e perfis.
- Catalog: acervo e metadados; a integracao para arquivos digitais ainda nao foi implementada.
- Lending: emprestimos, prazo e devolucoes.
- Engagement: avaliacoes e comentarios.
- Recommendation: ranking inicial e cache.
- Notification: registro em log de eventos de emprestimo e devolucao.
- Reporting: metricas derivadas dos eventos.

## Comunicacao

REST/HTTP e usado para requisicoes sincronos iniciadas pelo usuario. RabbitMQ e usado para integrar operacoes de dominio sem acoplamento temporal. Todos os eventos usam exchange topic, roteamento por nome de dominio e filas duraveis.

## Dados

O projeto segue Database-per-Service. Os bancos sao isolados por containers e volumes Docker. O Redis contem dados derivados temporarios. O MinIO representa o armazenamento de objetos dos livros digitais.

## Seguranca

- Senhas utilizam derivacao scrypt com sal aleatorio.
- Login gera JWT com expiracao de duas horas.
- Operacoes de emprestimo e avaliacao exigem autenticacao.
- Cadastro de livros exige papel `librarian`.
- A demonstracao aceita esse papel no cadastro e nao verifica se o usuario de um emprestimo corresponde ao token. Essas permissoes precisam ser revistas antes de qualquer uso publico.
- Nao se deve compartilhar o segredo JWT entre ambientes; em producao ele deve vir de um secret manager.
