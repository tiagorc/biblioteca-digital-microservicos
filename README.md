# Sistema de Gerenciamento de Biblioteca Digital

Euler Carvalho - C160774
Projeto academico para demonstrar microsservicos, conteinerizacao, mensageria assincrona, persistencia distribuida e integracao continua.

## Arquitetura

```mermaid
flowchart LR
  Browser["Navegador"] --> Gateway["API Gateway"]
  Gateway --> Identity["Identity"]
  Gateway --> Catalog["Catalog"]
  Gateway --> Lending["Lending"]
  Gateway --> Engagement["Engagement"]
  Gateway --> Recommendation["Recommendation"]
  Gateway --> Reporting["Reporting"]

  Identity --> IdentityDB[("PostgreSQL Identity")]
  Catalog --> CatalogDB[("PostgreSQL Catalog")]
  Lending --> LendingDB[("PostgreSQL Lending")]
  Engagement --> EngagementDB[("PostgreSQL Engagement")]
  Reporting --> ReportingDB[("PostgreSQL Reporting")]
  Recommendation --> Redis[("Redis")]
  MinIO[("MinIO/S3 - previsto para arquivos")]

  Catalog --> RabbitMQ["RabbitMQ"]
  Lending --> RabbitMQ
  Engagement --> RabbitMQ
  RabbitMQ --> Recommendation
  RabbitMQ --> Notification["Notification Worker"]
  RabbitMQ --> Reporting
```

Para diagramas detalhados e justificativas, consulte [docs/architecture.md](docs/architecture.md) e [docs/adr](docs/adr).

## Funcionalidades

- Cadastro e autenticacao de usuarios.
- Catalogo com cadastro, consulta e pesquisa de livros.
- Empréstimos e devolucoes.
- Avaliacoes e comentarios.
- Recomendacoes baseadas em emprestimos e avaliacoes.
- Notificacoes assincronas registradas por eventos.
- Painel simples de metricas.
- Interface web demonstrativa.

## Tecnologias

| Necessidade | Tecnologia |
|---|---|
| Linguagem | Node.js 24 |
| Interface HTTP | Express |
| Bancos relacionais | PostgreSQL 16 |
| Cache | Redis 7 |
| Mensageria | RabbitMQ 3 |
| Arquivos digitais | MinIO |
| Conteineres | Docker Compose |
| CI | GitHub Actions |

Os servicos transacionais usam bancos PostgreSQL separados. Os processos assincronos recebem eventos pelo RabbitMQ; a recomendacao usa Redis e consulta o catalogo por HTTP.

## Rotas

| Dominio | Rotas principais |
|---|---|
| Interface | `/` |
| Identidade | `/api/identity/register`, `/api/identity/login` |
| Catalogo | `/api/catalog/books`, `/api/catalog/books/:id` |
| Emprestimos | `/api/lending/loans`, `/api/lending/loans/:id/return` |
| Avaliacoes | `/api/engagement/ratings` |
| Recomendacoes | `/api/recommendation/users/:userId` |
| Relatorios | `/api/reporting/summary` |

## Requisitos

- [Git](https://git-scm.com/downloads) para clonar o repositorio, ou o ZIP baixado do GitHub.
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) iniciado, ou Docker Engine com o plugin Docker Compose. No Windows, habilite o WSL 2 quando solicitado pela instalacao do Docker Desktop.
- Internet para baixar as imagens publicas do Docker Hub e os pacotes do [npm publico](https://registry.npmjs.org/).
- Portas locais livres: `8080`, `9000`, `9001` e `15672`.
- Apenas para executar testes fora dos containers: [Node.js 24](https://nodejs.org/) com npm.

Nao e necessario instalar Node.js, PostgreSQL, RabbitMQ ou Redis na maquina para executar o projeto com Docker.

## Executando com Docker Compose

1. Abra um terminal e verifique se o Docker esta iniciado:

```bash
docker --version
docker compose version
docker info
```

2. Clone o repositorio e entre na pasta. Substitua a URL pela URL do repositorio no GitHub; se usou o ZIP, descompacte-o e entre na pasta extraida.

```bash
git clone https://github.com/tiagorc/biblioteca-digital-microservicos
cd biblioteca-digital-microservicos
```

3. Na pasta onde fica `compose.yaml`, execute:

```bash
docker compose up --build -d
docker compose ps
```

A primeira execucao baixa as imagens, instala as dependencias dentro dos containers e inicializa os bancos; pode levar alguns minutos. Aguarde os bancos e o RabbitMQ ficarem saudaveis e os servicos iniciarem. Use `docker compose logs -f` para acompanhar os logs e `Ctrl+C` para sair dos logs sem parar os containers.

4. Acesse http://localhost:8080. Na interface:

   1. Clique em **Pesquisar** e anote o ID de um livro.
   2. Registre um usuario com nome, email e senha de pelo menos seis caracteres e anote o ID retornado.
   3. Clique em **Fazer login**; o token e preenchido automaticamente.
   4. Informe os IDs do usuario e do livro e clique em **Criar emprestimo**.
   5. Em **Relatorios**, clique em **Atualizar resumo**. Aguarde alguns segundos para o processamento assincrono.

Enderecos:

- Aplicacao: http://localhost:8080
- RabbitMQ Management: http://localhost:15672
- Usuario: `library`
- Senha: `library`
- Console do MinIO: http://localhost:9001
- Usuario: `library`
- Senha: `library-secret`

Para encerrar:

```bash
docker compose down
```

Para remover tambem os volumes de dados **e apagar todos os dados criados na demonstracao**:

```bash
docker compose down -v
```

## Exemplo de uso da API no PowerShell

Execute os comandos abaixo na ordem, com os containers iniciados. Use outro email caso ele ja esteja cadastrado.

```powershell
$base = 'http://localhost:8080/api'
$cadastro = @{ name = 'Ana Silva'; email = 'ana@example.com'; password = '123456' } | ConvertTo-Json
$usuario = Invoke-RestMethod -Method Post -Uri "$base/identity/register" -ContentType 'application/json' -Body $cadastro
$login = @{ email = 'ana@example.com'; password = '123456' } | ConvertTo-Json
$sessao = Invoke-RestMethod -Method Post -Uri "$base/identity/login" -ContentType 'application/json' -Body $login
$livros = Invoke-RestMethod -Uri "$base/catalog/books"
$livros | Format-Table id, title, author
$emprestimo = @{ user_id = $usuario.id; book_id = $livros[0].id; days = 14 } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "$base/lending/loans" -Headers @{ Authorization = "Bearer $($sessao.token)" } -ContentType 'application/json' -Body $emprestimo
```

O catalogo inicial contem tres livros. Os scripts SQL sao executados apenas quando os volumes dos bancos sao criados pela primeira vez.

## Solucao de problemas

- Se `docker info` falhar, inicie o Docker Desktop e confira se o daemon esta disponivel.
- Se alguma porta estiver ocupada, pare o programa que a utiliza ou altere o mapeamento correspondente em `compose.yaml`.
- Consulte `docker compose ps` e `docker compose logs --tail=100` para identificar containers ou servicos com erro.
- Se os dados iniciais ou credenciais de uma versao anterior persistirem, execute `docker compose down -v` e depois `docker compose up --build -d`. Isso apaga todos os dados dos volumes deste projeto.
- Se o navegador retornar erro logo apos iniciar, aguarde os servicos e confira os logs. A disponibilidade do gateway nao garante que todos os demais servicos ja estejam prontos.

## Testes

Sem Docker:

```bash
npm ci --registry=https://registry.npmjs.org/
npm test
```

Com Docker, o compose valida o ambiente completo:

```bash
docker compose config
docker compose up --build
```

Os testes locais verificam estrutura, sintaxe e envio do token pela interface; nao substituem testes de integracao com os containers.

## Limitacoes da versao atual

- O MinIO esta configurado, mas o upload e o download de livros ainda nao foram implementados.
- As recomendacoes usam popularidade global, nao o historico individual; a pontuacao em memoria se perde ao reiniciar o servico.
- As notificacoes sao registradas em log, sem envio de email ou aviso automatico de prazo.
- A entrega de eventos nao usa outbox e pode falhar se o broker estiver indisponivel.
- As credenciais do Compose sao apenas para demonstracao local; a aplicacao nao esta pronta para producao.
- O cadastro aceita o perfil de bibliotecario e as operacoes de emprestimo nao verificam se o usuario informado corresponde ao token. Nao exponha esta demonstracao na internet.
- `node_modules` e gerado pelo npm e nao deve ser enviado ao GitHub; as dependencias sao instaladas novamente a partir do lockfile.

## Integracao continua

A pipeline em [.github/workflows/ci.yml](.github/workflows/ci.yml):

1. Instala as dependencias.
2. Executa os testes.
3. Valida o Compose e constroi as imagens dos servicos.

A expansao recomendada para producao inclui publish das imagens no GitHub Container Registry e deploy em ambiente de conteineres.

## Estrutura

```text
.
|-- compose.yaml
|-- Dockerfile
|-- README.md
|-- databases/             # scripts de inicializacao por banco
|-- docs/
|   |-- architecture.md
|   `-- adr/
|-- services/
|   |-- gateway/
|   |-- identity/
|   |-- catalog/
|   |-- lending/
|   |-- engagement/
|   |-- recommendation/
|   |-- notification/
|   `-- reporting/
`-- tests/
```
