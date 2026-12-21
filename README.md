# Estudo Livre

Organizador de estudos para concursos, self-hosted. Veja `CONTEXT.md` e `docs/adr/`.

## Requisitos

- Docker Engine com o plugin Docker Compose v2 (`docker compose version`). O arquivo de produção usa a tag `!reset`; se o seu Compose for antigo e recusar a tag, atualize o Docker Compose.
- Para desenvolvimento local: Node.js 26.15.1, npm e PostgreSQL 17.

## Subir com Docker Compose

```bash
cp .env.example .env
openssl rand -base64 32   # cole o resultado em BETTER_AUTH_SECRET no .env
docker compose up -d --build
```

Acesse `http://localhost:3000` (ou a porta definida em `PORTA`), clique em **Criar conta** e cadastre o primeiro Usuário.

### Variáveis de ambiente (`.env`)

O Compose lê o `.env` para preencher os valores abaixo e repassa ao container só as variáveis listadas em `environment` no `docker-compose.yml`.

| Variável | Padrão | Efeito |
| --- | --- | --- |
| `BETTER_AUTH_SECRET` | obrigatória | Segredo do Better Auth. O Compose recusa subir sem ela; gere com `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | `http://localhost:3000` | Endereço público da instância, o mesmo que o navegador abre. Com domínio e HTTPS, use `https://estudo.seudominio.com`. |
| `CADASTRO_ABERTO` | `true` | `false` fecha o cadastro. O primeiro Usuário vira Admin e ainda pode se cadastrar. |
| `PORTA` | `3000` | Porta publicada na máquina que aponta para a porta 3000 do container. Aceita um número (`3000`) ou um endereço:porta (`127.0.0.1:3000`). |
| `SMTP_HOST` | vazio | Servidor SMTP. Sem ele, não há recuperação de senha por e-mail. |
| `SMTP_PORT` | `587` | Porta do SMTP; a 465 usa conexão segura. |
| `SMTP_USUARIO` | vazio | Usuário do SMTP, se o servidor exigir autenticação. |
| `SMTP_SENHA` | vazio | Senha do SMTP. |
| `SMTP_REMETENTE` | vazio | Endereço remetente aceito pelo seu servidor SMTP. |

O `DATABASE_URL` do `.env.example` (`localhost:5432`) serve para desenvolvimento no host. No Compose, o app recebe `postgres://estudo:estudo@db:5432/estudo` e fala com o serviço `db` pela rede interna.

### Primeiro acesso e senhas

- O primeiro Usuário cadastrado vira Admin. `CADASTRO_ABERTO=false` fecha o cadastro para os próximos.
- O Admin redefine a senha de qualquer Usuário em **Usuários**; as sessões abertas dele são encerradas.
- Com `SMTP_HOST` definido, aparece **Esqueci minha senha** e o Usuário recebe o link de redefinição por e-mail. Sem SMTP, a recuperação é só pelo Admin.

### Produção com a imagem publicada

Cada push na `main` publica a imagem pública `ghcr.io/guilhermeluan/estudo-livre` no GHCR (puxa sem login) depois que typecheck, testes e build passam, com as tags `main` e `sha-<commit>`. Para usar a imagem em vez de buildar no servidor, combine os dois arquivos:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

As migrations rodam sozinhas na subida do container (`node scripts/migrar.mjs` antes do `next start`).

**HTTPS e proxy reverso:** o container serve HTTP na porta 3000 e o Compose publica `${PORTA:-3000}:3000` em todas as interfaces da máquina por padrão. Em produção, coloque um proxy reverso com HTTPS na frente (Caddy, Nginx, Traefik). Para limitar a porta ao próprio host, defina `PORTA=127.0.0.1:3000` no `.env` (funciona na interpolação do Compose) ou use firewall. Se o proxy rodar em outro container, o `127.0.0.1` do host não o alcança: aí o proxy precisa chegar ao app pela rede do Docker (ou use firewall). Ajuste `BETTER_AUTH_URL` para a URL pública com `https://`. O MCP exige HTTPS em produção, porque o token viaja no cabeçalho a cada requisição.

Para atualizar:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml pull
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

As migrations pendentes são aplicadas no start do container novo.

## Backup

**Por Usuário, na tela Backup:** **Exportar backup** baixa um JSON com os Ciclos (ativos e arquivados), Matérias, Etapas, Tópicos, Registros de estudo, Voltas, Cartões de revisão e log de revisão. **Importar** substitui todos os Ciclos daquele Usuário pelos do arquivo; a importação é recusada com o Cronômetro aberto (rodando ou pausado), então pare ou descarte antes de importar. O arquivo tem limite de 50 MB e não inclui dados da conta (e-mail, nome, senha, Admin, sessões) nem o Cronômetro.

**Instância inteira, pelo Postgres:** os dados ficam no volume nomeado `dados` (o Docker prefixa com o nome do projeto). Para gerar um dump pelo container `db`:

```bash
docker compose exec -T db pg_dump -U estudo -d estudo > estudo-livre.sql
```

Para restaurar num banco vazio (instância nova), pare o app, importe com `psql` no mesmo container e suba o app de novo:

```bash
docker compose stop app
docker compose exec -T db psql -U estudo -d estudo < estudo-livre.sql
docker compose start app
```

## MCP (leitura e escrita)

O app expõe um servidor MCP remoto em `/api/mcp` (Streamable HTTP) com ferramentas de leitura e escrita nos dados de estudo do próprio Usuário. O acesso usa um token de API por Usuário, enviado em `Authorization: Bearer <token>`; só o hash SHA-256 fica no banco.

- Gere, copie e revogue tokens em **Configurações → Acesso via MCP**.
- Ou pela linha de comando, dentro do container `app` (que já tem `DATABASE_URL`):

```bash
docker compose exec app node scripts/mcp-token.mjs criar <email> [nome]
docker compose exec app node scripts/mcp-token.mjs listar <email>
docker compose exec app node scripts/mcp-token.mjs revogar <email> <id-do-token>
```

- Endpoint: `https://<sua-instancia>/api/mcp`.
- Exemplo de configuração de cliente (inclusive no OpenBot), lista de ferramentas e regras de erro: [docs/mcp.md](docs/mcp.md).
- O token não dá acesso a Admin, Backup nem gestão de usuários.

## Desenvolvimento local

Requisitos: Node.js 26.15.1 (o mesmo do `Dockerfile` e do CI), npm e PostgreSQL 17.

1. Suba um Postgres acessível na `DATABASE_URL` do `.env.example` (`localhost:5432`). O serviço `db` do `docker-compose.yml` não publica a porta 5432 no host; para desenvolvimento, suba um separado:

```bash
docker run --rm -d --name estudo-livre-dev-pg \
  -e POSTGRES_USER=estudo -e POSTGRES_PASSWORD=estudo -e POSTGRES_DB=estudo \
  -p 5432:5432 postgres:17-alpine
```

2. Instale as dependências, crie o `.env` e aplique as migrations antes do primeiro `npm run dev`:

```bash
npm ci
cp .env.example .env
set -a; . ./.env; set +a
npm run db:migrate
npm run dev
```

O `scripts/migrar.mjs` lê `DATABASE_URL` do ambiente e não carrega o `.env` sozinho; por isso o `set -a; . ./.env; set +a` (ou rode `node --env-file=.env scripts/migrar.mjs`). O Next carrega o `.env` nos comandos `npm run dev` e `npm run build`.

3. Testes, checagem de tipos e build:

```bash
npm test            # Postgres descartável via Docker; ou use TEST_DATABASE_URL
npm run typecheck
npm run build
```

O `npm test` sobe um container `postgres:17-alpine` descartável na porta 54329 (ou usa o banco de `TEST_DATABASE_URL`), aplica as migrations e limpa as tabelas entre os testes; use um banco dedicado a testes.
