# MCP do Estudo Livre

O Estudo Livre tem um servidor **MCP remoto** embutido no próprio Next.js, em `/api/mcp`, com ferramentas de **leitura e escrita** nos dados de estudo do Usuário dono do token. Toda ferramenta chama os casos de uso existentes: as mesmas validações, transações e regras das telas valem para o MCP.

| Item | Valor |
| --- | --- |
| Endpoint | `https://<sua-instancia>/api/mcp` (na instância observada: `https://estudo-livre.dosk-homelab.com.br/api/mcp`) |
| Transporte | Streamable HTTP, sem sessão (cada requisição é independente); respostas em JSON ou stream SSE conforme a revisão do protocolo/cliente |
| Protocolo | Serve clientes da revisão 2026-07-28 e também os da linha 2025 (`initialize` legado, sem sessão) |
| Autenticação | Cabeçalho `Authorization: Bearer el_mcp_...`; token por Usuário |
| SDK | `@modelcontextprotocol/server` 2.6.0 (servidor) e `@modelcontextprotocol/client` 2.6.0 (testes) |

## Autenticação e tokens

- O token identifica **um único Usuário** e dá acesso de leitura e escrita aos dados de estudo dele. Não há ferramentas de Admin, Backup, importação de backup ou gestão de usuários.
- O banco guarda só o **hash SHA-256** do token e um prefixo curto para exibição. O texto puro aparece **uma única vez**, na criação; copie e guarde como uma senha.
- Requisições sem token, com token inválido ou com token revogado recebem **401** em JSON (`{ "erro": "Token de acesso inválido ou ausente." }`), sem cookie e sem redirecionamento para `/entrar`.
- A revogação vale imediatamente para qualquer cliente que esteja usando o token. Use HTTPS em produção: o token viaja no cabeçalho a cada requisição.

### Criar, listar e revogar pela interface

1. Entre no Estudo Livre e abra **Configurações**.
2. Na seção **Acesso via MCP**, dê um nome ao token (ex.: `Notebook`) e clique em **Criar token**.
3. Copie o token exibido na hora; ele não é mostrado de novo. A lista mostra nome, prefixo, data de criação, último uso e se está ativo ou revogado.
4. Para invalidar um token, clique em **Revogar** na linha dele e confirme. A lista mantém o histórico do token revogado.

### Criar, listar e revogar pela linha de comando

O script `scripts/mcp-token.mjs` faz a mesma gestão usando `DATABASE_URL` (já definida no container `app`):

```bash
docker compose exec app node scripts/mcp-token.mjs criar usuario@exemplo.com "Notebook"
docker compose exec app node scripts/mcp-token.mjs listar usuario@exemplo.com
docker compose exec app node scripts/mcp-token.mjs revogar usuario@exemplo.com <id-do-token>
```

O texto puro do token só sai na saída do comando `criar`. Guarde-o no gerenciador de segredos do cliente MCP; não o coloque em scripts versionados.

## Configuração no cliente MCP

### OpenBot

No OpenBot, abra **Configurações → Conectores e servidores MCP**, clique em **Adicionar servidor MCP** e preencha:

| Campo | Valor |
| --- | --- |
| Nome | `estudo-livre` |
| Transporte | `URL (HTTP)` |
| URL do servidor | `https://estudo-livre.dosk-homelab.com.br/api/mcp` |
| Cabeçalho 1 | nome `Authorization`, valor `Bearer el_mcp_COLE_SEU_TOKEN` (use **Adicionar cabeçalho**) |

Clique em **Testar conexão** para confirmar que o OpenBot conecta e enxerga as 37 ferramentas e depois em **Adicionar**. O OpenBot envia o cabeçalho `Authorization` em cada requisição, pelo transporte Streamable HTTP sem sessão; funciona nas revisões modernas do protocolo e na linha legada 2025.

### Outros clientes

O formato varia conforme o cliente. Este é um exemplo genérico para clientes que aceitam servidores HTTP em `mcpServers`, com `type: "http"` e `headers` (ajuste ao seu cliente):

```json
{
  "mcpServers": {
    "estudo-livre": {
      "type": "http",
      "url": "https://estudo-livre.dosk-homelab.com.br/api/mcp",
      "headers": {
        "Authorization": "Bearer el_mcp_COLE_SEU_TOKEN"
      }
    }
  }
}
```

Teste rápido com `curl` (lista as ferramentas):

```bash
curl -s https://estudo-livre.dosk-homelab.com.br/api/mcp \
  -H "Authorization: Bearer $ESTUDO_LIVRE_TOKEN" \
  -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```

Dependendo da revisão do protocolo negociada, a resposta vem como JSON ou como evento SSE (`event: message` + linha `data: {...}`); clientes MCP compatíveis tratam os dois formatos.

## Ferramentas

São 37 ferramentas: 11 de leitura e 26 de escrita. Todas devolvem JSON em um bloco de texto; as datas são dias em Brasília (`AAAA-MM-DD`) ou instantes ISO 8601 (UTC) quando o campo é um horário. Use os ids retornados pela leitura nas ferramentas de escrita.

### Leitura

| Ferramenta | O que retorna |
| --- | --- |
| `resumo_hoje` | Ciclos ativos com progresso e Próxima etapa, Ciclos arquivados e indicadores do dia e da semana |
| `detalhe_ciclo` | Etapas e Matérias com progresso, Tópicos por Matéria, Volta aberta e Próxima etapa |
| `listar_registros` | Registros de estudo do mais recente ao mais antigo, com filtros por `cicloId`, `materiaId` e `limite` (1 a 100; padrão 25) |
| `estatisticas` | Horas e acerto por Matéria, total de questões e últimas 8 semanas; filtro opcional por `cicloId` |
| `listar_revisoes` | Revisões vencidas e dos próximos 7 dias, com filtro por Ciclo e limite opcional de vencidas |
| `obter_materia` | Matéria, Tópicos (estudado, Registros, próxima Revisão) e totais |
| `consultar_cronometro` | Cronômetro atual (ou `null`), segundos estudados, se está rodando, Meta e segundos não registrados |
| `listar_voltas` | Voltas do Ciclo, da aberta para a mais antiga |
| `obter_faixas` | Faixas de acerto e Mínimo de questões do Ciclo |
| `obter_configuracao` | Meta padrão do botão Iniciar e Descanso padrão |
| `listar_materias_copiaveis` | Matérias de outros Ciclos do Usuário que podem ser copiadas para um Ciclo |

### Escrita: Ciclos, Etapas e Faixas

| Ferramenta | O que faz |
| --- | --- |
| `criar_ciclo` | Cria o Ciclo com a Volta 1; com `materias` (nome, questões da prova, dificuldade), gera a Sugestão de ciclo com Etapas |
| `renomear_ciclo` | Muda o nome de um Ciclo ativo |
| `gerar_etapas` | Refaz todas as Etapas pela Sugestão de ciclo (substitui as atuais; remove Matérias sem uso; preserva histórico) |
| `adicionar_etapa` | Acrescenta uma Etapa ao fim; reaproveita ou cria a Matéria pelo nome |
| `editar_etapa` | Muda Matéria e carga de uma Etapa |
| `remover_etapa` | Remove uma Etapa; a Matéria só sai se ficar sem uso |
| `reordenar_etapas` | Define a nova ordem com a lista completa de ids das Etapas |
| `reiniciar_volta` | Fecha a Volta informada e abre a seguinte; recusa se ela já foi reiniciada |
| `arquivar_ciclo` / `reativar_ciclo` | Tira o Ciclo da Hoje e das sugestões, mantendo o histórico, ou devolve-o |
| `copiar_materia` | Copia uma Matéria de outro Ciclo do Usuário com os Tópicos (não estudados), sem Registros nem Cartões |
| `salvar_faixas` | Salva Faixas de acerto e Mínimo de questões; vale para os Registros seguintes |

### Escrita: Tópicos, Registros, Cronômetro e Configuração

| Ferramenta | O que faz |
| --- | --- |
| `criar_topico` / `renomear_topico` / `excluir_topico` / `marcar_topico` | Gestão dos Tópicos de uma Matéria; excluir mantém os Registros, sem o vínculo |
| `importar_topicos` | Importa Tópicos, um por linha, ignorando vazios e repetidos (até 200 por vez) |
| `registrar_estudo` | Registra um Registro de estudo em uma Matéria de Ciclo ativo (não mexe no Cronômetro) |
| `editar_registro` / `excluir_registro` | Substitui os dados de um Registro (inclusive a Matéria) ou exclui definitivamente, recalculando os Cartões |
| `iniciar_cronometro` | Inicia o Cronômetro (único por Usuário) com Matéria, Tópico opcional e Meta 30/50 ou Livre |
| `pausar_cronometro` / `retomar_cronometro` / `descartar_cronometro` | Pausa, retoma ou descarta o Cronômetro |
| `registrar_estudo_do_cronometro` | Registra o trecho não registrado com a duração do Cronômetro; `continuar` mantém rodando, `parar` encerra. Registro e Cronômetro mudam na mesma transação; erros de negócio não pausam o Cronômetro e tempo já registrado não duplica |
| `salvar_configuracao` | Salva Meta padrão (30, 50 ou `null` para Livre) e/ou Descanso padrão (5 a 10 min) |

Ferramentas que apagam ou substituem dados (`gerar_etapas`, `remover_etapa`, `reiniciar_volta`, `excluir_topico`, `excluir_registro`, `descartar_cronometro`) vêm com `destructiveHint: true`; as de leitura vêm com `readOnlyHint: true`. O cliente MCP pode pedir confirmação antes de chamá-las.

## Erros e limites

- Erros de validação e de negócio (nome vazio, carga inválida, acertos maiores que questões, Ciclo arquivado, Cronômetro inexistente, id de outro Usuário etc.) voltam como resultado de ferramenta com `isError: true` e a mensagem em português; o servidor continua atendendo.
- Erros de esquema dos argumentos (campo obrigatório ausente, tipo errado, valor fora do intervalo permitido) também voltam com `isError: true`, com a mensagem padrão do SDK.
- O acesso é sempre restrito ao Usuário do token: ids de outro Usuário respondem como não encontrados e listagens não trazem dados alheios.
- `listar_registros` devolve os Registros mais recentes (padrão 25; máximo 100 por chamada) e o campo `temMais` indica se há mais no filtro. Não há paginação por cursor: para conjuntos menores, filtre por Ciclo (`cicloId`) ou Matéria (`materiaId`).
