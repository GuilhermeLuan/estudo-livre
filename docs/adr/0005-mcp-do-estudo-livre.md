# MCP remoto embutido no app, autenticado por token de API por Usuário

O Estudo Livre expõe um servidor MCP (Model Context Protocol) remoto em `/api/mcp`, dentro do próprio Next.js, para que clientes compatíveis leiam e escrevam os dados de estudo do Usuário dono de um token de API. Toda operação passa pelos casos de uso existentes, com as mesmas validações, transações e regras das telas; o token identifica um único Usuário e não tem acesso a Admin, Backup ou gestão de usuários. O app continua self-hosted, sem serviço externo novo e sem sessão de MCP armazenada.

## Contexto

- O app é um Next.js com Postgres e Better Auth, distribuído em Docker Compose (ADR 0003). Usuários querem conectar assistentes e clientes MCP para consultar e registrar o estudo fora das telas.
- As regras de negócio já vivem em `src/casos-de-uso` e são aplicadas pelas telas e rotas. Um servidor MCP que falasse direto com o banco criaria um segundo conjunto de regras e divergiria do app.
- Clientes MCP não têm cookie de sessão do navegador e podem rodar em outro dispositivo. É preciso uma credencial própria, revogável, que não seja a senha do Usuário.
- O banco pode ser comprometido ou copiado em backup. Guardar o texto puro dos tokens transformaria esse vazamento em acesso imediato a todas as contas.
- Dados de estudo são privados. Qualquer ferramenta precisa enxergar apenas o Usuário do token, inclusive quando receber ids de outro Usuário.
- O servidor MCP não deve oferecer ferramentas administrativas, de Backup ou de gestão de usuários.

## Decisão

### Porta HTTP e transporte

- O endpoint é `src/app/api/mcp/route.ts`, uma rota Node.js dinâmica que delega para `responderMcp(db, request)` em `src/app/api/mcp/responder.ts`. O `src/proxy.ts` exclui `/api/mcp` e `/api/mcp/` do redirecionamento para `/entrar`, para que a autenticação seja feita pelo próprio endpoint, sem cookie e sem redirecionamento.
- O transporte é Streamable HTTP sem sessão: cada requisição é independente. O SDK é `@modelcontextprotocol/server` 2.6.0, com `@modelcontextprotocol/client` 2.6.0 nos testes e `zod` fixado em 4.6.7.
- O handler é criado por banco (`createMcpHandler` guardado em `WeakMap<Db, handler>`) e atende clientes da revisão 2026-07-28 e também clientes legados da linha 2025 (`legacy: "stateless"`). `responseMode: "json"` faz clientes modernos receberem um JSON único; o fallback legado sem sessão do SDK pode responder em SSE (`event: message` + `data: {...}`), o que clientes compatíveis tratam.
- A fábrica do servidor MCP recebe `db` e `usuarioId` por requisição. O `usuarioId` vem de `authInfo.clientId`, preenchido pelo wrapper depois de validar o token. Nenhuma ferramenta aceita id de Usuário como argumento.
- Requisições sem `Authorization: Bearer <token>`, com token inválido ou revogado recebem 401 em JSON (`{ "erro": "Token de acesso inválido ou ausente." }`), com `WWW-Authenticate: Bearer realm="estudo-livre"`, `Cache-Control: no-store` e `X-Content-Type-Options: nosniff`, sem redirecionar. `GET`, `POST` e `DELETE` passam pelo mesmo teste de token.

### Token de API por Usuário

- Cada token é gerado com 32 bytes aleatórios em base64url, com o prefixo `el_mcp_` (50 caracteres no total), e pertence a exatamente um Usuário. O texto puro só é retornado na criação; não é guardado nem pode ser recuperado depois.
- O banco guarda apenas o hash SHA-256 do token e um prefixo curto de 12 caracteres para exibição na lista. Como o token tem alta entropia e nunca é escolhido pelo Usuário, o hash basta para conferir a credencial sem permitir recuperá-la a partir do banco.
- A tabela `token_mcp` (`drizzle/0015_token_mcp.sql`) tem `id`, `usuario_id` (FK para `user`, `ON DELETE CASCADE`), `nome`, `prefixo`, `hash` único, `criado_em`, `ultimo_uso_em` e `revogado_em`, com índice por `usuario_id`. A autenticação atualiza `ultimo_uso_em` apenas quando o hash confere e `revogado_em` é nulo; a comparação é a igualdade do índice único no banco.
- A revogação é lógica (`revogado_em` preenchido) e vale imediatamente: a próxima requisição com o token já recebe 401. O histórico do token revogado permanece na lista. Um token só pode ser listado ou revogado pelo próprio Usuário; token de outro Usuário responde como não encontrado.
- Um Usuário pode ter vários tokens ativos para separar dispositivos ou clientes e revogar um sem derrubar os demais. A credencial é um segredo bearer: em produção o endpoint deve ficar atrás de HTTPS e o token deve ser guardado no gerenciador de segredos do cliente, nunca em repositório.

### Gestão de tokens

- **UI:** a página Configurações tem a seção "Acesso via MCP" (`src/app/configuracoes-mcp.tsx`), com criação por nome, exibição única do token criado, lista com prefixo, criação, último uso e situação, e revogação com confirmação. As server actions em `src/app/acoes-mcp.ts` exigem sessão (`exigirUsuario`), operam em nome do Usuário da sessão e usam as funções de `src/mcp/tokens.ts`.
- **CLI:** `scripts/mcp-token.mjs` oferece `criar <email> [nome]`, `listar <email>` e `revogar <email> <id>` usando `DATABASE_URL`. É a saída para quem administra a instância pelo container, sem abrir o navegador. O comando `criar` mostra o texto puro uma única vez e o grava apenas como hash; os demais comandos nunca o exibem.
- A validação do nome (obrigatório, até 60 caracteres) e a regra de propriedade do token ficam na camada de tokens, que é infraestrutura de credencial e não regra de negócio de estudo.

### Ferramentas de leitura e escrita

- São 37 ferramentas em `src/mcp/servidor.ts`, com nomes em português no formato `snake_case`, agrupadas por área: 11 de leitura (`resumo_hoje`, `detalhe_ciclo`, `listar_registros`, `estatisticas`, `listar_revisoes`, `obter_materia`, `consultar_cronometro`, `listar_voltas`, `obter_faixas`, `obter_configuracao`, `listar_materias_copiaveis`) e 26 de escrita (Ciclos, Etapas, Faixas, Tópicos, Registros, Cronômetro e Configuração).
- Toda ferramenta chama um caso de uso existente. Não há SQL solto que pule validação de estudo, cálculo de revisão, transação de Registro ou regra de Volta. As ferramentas devolvem JSON em um bloco de texto; datas sem hora são dias em Brasília (`AAAA-MM-DD`) e instantes são ISO 8601 em UTC.
- Ferramentas de leitura levam `readOnlyHint: true`; as que apagam ou substituem dados (`gerar_etapas`, `remover_etapa`, `reiniciar_volta`, `excluir_topico`, `excluir_registro`, `descartar_cronometro`) levam `destructiveHint: true` para o cliente pedir confirmação. Todas declaram `openWorldHint: false`; as demais anotações (`idempotentHint`) descrevem o comportamento real de cada uma.
- O Cronômetro tem ferramentas próprias (`iniciar_cronometro`, `pausar_cronometro`, `retomar_cronometro`, `descartar_cronometro`, `registrar_estudo_do_cronometro`). Esta última aceita `modo: "continuar"` ou `"parar"`, pré-valida os dados antes de pausar, confirma o Registro e a mudança do Cronômetro na mesma transação de `registrarEstudo` e não duplica tempo já registrado. Sem 1 minuto novo, devolve `Ainda não há 1 minuto para registrar.` com `isError: true` sem pausar nem encerrar o Cronômetro.
- O acesso é somente aos dados de estudo do dono do token. Não existem ferramentas de Admin, Backup, importação de backup ou gestão de usuários.

### Validação, erros e isolamento

- Os argumentos são descritos com esquemas Zod. Erro de esquema (campo obrigatório ausente, tipo errado, valor fora do intervalo) volta como resultado de ferramenta com `isError: true`, sem derrubar o servidor.
- `executar` captura `ValidacaoError` e `NaoEncontradoError` dos casos de uso e devolve `isError: true` com a mensagem em português; erros inesperados são registrados no log do servidor e devolvem uma mensagem genérica, sem detalhes internos. As mensagens de negócio são as mesmas das telas.
- O isolamento vem do token, não de um parâmetro: o `usuarioId` é fixado por requisição e os casos de uso filtram por esse Usuário. Um id de Ciclo, Matéria, Etapa, Tópico ou Registro pertencente a outro Usuário responde como não encontrado, e listagens não trazem dados alheios.
- Não há escopo granular por ferramenta nem por recurso: qualquer token ativo do Usuário permite ler e escrever todos os dados de estudo dele, inclusive excluir. O escopo é "dono do token", e a contenção é a revogação imediata. Limitação de taxa, se necessária contra abuso, fica na infraestrutura de borda, não no processo do MCP.

## Opções descartadas

- **Serviço MCP separado (outro container ou função)**: isolaria o processo, mas duplicaria autenticação, configuração e acesso aos casos de uso, além de criar mais uma superfície de rede em uma instalação self-hosted. Embutido no Next.js reaproveita o mesmo banco, os mesmos casos de uso e o mesmo deploy.
- **SDK v1 (`@modelcontextprotocol/sdk`) com sessões**: exigiria armazenar e limpar sessões e lidar com estado em cada instância. O SDK v2 sem sessão atende leitura e escrita com menos peças; a compatibilidade legada fica em `legacy: "stateless"`.
- **Cookies de sessão do navegador ou login OAuth completo**: cookie não serve para clientes MCP em outro dispositivo e amplia o risco de CSRF; OAuth resolveria delegação e escopos finos, mas adiciona um servidor de autorização e fluxo interativo que o caso de uso pessoal não pede. Tokens revogáveis por Usuário são a solução mais simples que atende ao aceite.
- **Token único global ou token por escopo**: o global quebra o isolamento entre Usuários; escopos por ferramenta ou recurso multiplicam a interface e a gestão sem requisito atual. Vários tokens por Usuário já permitem separar clientes e revogar individualmente.
- **Guardar o token em texto puro ou cifrado de forma reversível**: texto puro vaza acesso em backup ou leitura do banco; cifra reversível só troca o segredo de lugar. Hash SHA-256 de um valor aleatório de 256 bits é suficiente para conferir e inútil para recuperar.
- **Ferramentas que chamam SQL direto ou uma única ferramenta genérica `executar_sql`**: SQL direto duplicaria regras e criaria risco de escrita inconsistente; uma ferramenta genérica de execução exporia demais e não descreveria as operações ao cliente. Ferramentas específicas por caso de uso são mais descobríveis, validáveis e seguras.
- **Só leitura no MCP**: mais simples, mas não atende a quem quer registrar estudo, gerir Tópicos e usar o Cronômetro pelo cliente; a escrita passa pelas mesmas validações e anotações de risco.

## Consequências

- O deploy continua sendo o mesmo app e o mesmo Postgres, com uma migração nova (`token_mcp`) e sem variável de ambiente obrigatória adicional. Quem usa a CLI precisa de `DATABASE_URL`, já disponível no container `app`.
- Qualquer cliente MCP compatível com Streamable HTTP e cabeçalho `Authorization` pode ler e escrever os dados de estudo do Usuário. Clientes antigos e chamadas HTTP cruas podem receber respostas em SSE em vez de JSON; a documentação e os clientes oficiais precisam aceitar os dois formatos.
- O token dá acesso total aos dados de estudo do dono até ser revogado; não há escopo por ferramenta, recuperação do texto puro nem limite de taxa embutido. Vazamento do token deve ser tratado com revogação imediata, e HTTPS é obrigatório em produção.
- Erros de negócio viram resultado de ferramenta com `isError: true` e mensagem em português; erros inesperados não expõem pilha nem SQL ao cliente, mas ficam no log do servidor. Isso mantém o servidor atendendo após entradas inválidas.
- A superfície MCP cresce junto com os casos de uso: ferramenta nova deve chamar um caso de uso existente, declarar anotações corretas e testes de isolamento entre Usuários. Ferramentas administrativas ficam fora por decisão explícita.
