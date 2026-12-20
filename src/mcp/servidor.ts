import { McpServer, type CallToolResult } from "@modelcontextprotocol/server";
import * as z from "zod/v4";
import {
  adicionarEtapa,
  arquivarCiclo,
  copiarMateria,
  criarCiclo,
  criarTopico,
  descartarCronometro,
  editarEtapa,
  editarRegistro,
  excluirRegistro,
  excluirTopico,
  gerarEtapas,
  importarTopicos,
  iniciarCronometro,
  listarMateriasCopiaveis,
  listarRegistros,
  listarRevisoes,
  listarVoltas,
  marcarTopico,
  NaoEncontradoError,
  obterCiclo,
  obterConfiguracao,
  obterCronometro,
  obterEstatisticas,
  obterFaixas,
  obterHome,
  obterMateria,
  pararCronometro,
  pausarCronometro,
  reativarCiclo,
  registrarEstudo,
  reiniciarVolta,
  removerEtapa,
  renomearCiclo,
  renomearTopico,
  reordenarEtapas,
  retomarCronometro,
  salvarDescansoPadrao,
  salvarFaixas,
  salvarMetaPadrao,
  ValidacaoError,
  type Usuario,
} from "@/casos-de-uso";
import { validarDescanso } from "@/casos-de-uso/configuracao";
import { minutosDoTrecho, validarMeta } from "@/casos-de-uso/cronometro";
import { validar } from "@/casos-de-uso/estudo";
import type { Db } from "@/db";
import { DIFICULDADES, TIPOS_DE_ESTUDO, TRECHO_MINIMO_SEGUNDOS } from "@/dominio";
import { NOTAS } from "@/revisao";

export const NOME_SERVIDOR_MCP = "estudo-livre";
export const VERSAO_SERVIDOR_MCP = "1.0.0";

export const INSTRUCOES_SERVIDOR_MCP = [
  "MCP do Estudo Livre: lê e escreve os dados de estudo do Usuário dono do token, sempre pelos casos de uso do app.",
  "Use os ids retornados pelas ferramentas de leitura (cicloId, materiaId, etapaId, topicoId, registroId) nas ferramentas de escrita.",
  "Datas são dias no fuso de Brasília (AAAA-MM-DD) e instantes em ISO 8601 (UTC).",
  "Ferramentas destrutivas (excluir, remover, descartar, gerar_etapas, reiniciar_volta) pedem confirmação do lado de quem chama.",
].join(" ");

type Opcoes = { db: Db; usuarioId: string; agora?: () => Date };

const texto = (valor: unknown): CallToolResult => ({
  content: [{ type: "text", text: typeof valor === "string" ? valor : JSON.stringify(valor) }],
});

const falha = (mensagem: string): CallToolResult => ({ content: [{ type: "text", text: mensagem }], isError: true });

/** Traduz erros de negócio em resultado de ferramenta com isError; erros inesperados não vazam detalhes. */
async function executar(operacao: () => Promise<unknown>): Promise<CallToolResult> {
  try {
    return texto(await operacao());
  } catch (erro) {
    if (erro instanceof ValidacaoError || erro instanceof NaoEncontradoError) return falha(erro.message);
    console.error("[mcp] erro inesperado ao executar ferramenta:", erro);
    return falha("Não foi possível concluir a operação. Tente novamente.");
  }
}

const confirmar = (operacao: () => Promise<void>) =>
  executar(async () => {
    await operacao();
    return { ok: true };
  });

const anotacoes = (hints: { leitura?: boolean; destrutiva?: boolean; idempotente?: boolean }) => ({
  readOnlyHint: hints.leitura ?? false,
  destructiveHint: hints.destrutiva ?? false,
  idempotentHint: hints.idempotente ?? false,
  openWorldHint: false,
});

const id = (descricao: string) => z.string().trim().min(1).describe(descricao);

const materiaDaSugestao = z.object({
  nome: z.string().describe('Nome da Matéria, ex.: "Direito do Trabalho".'),
  questoesDaProva: z.number().int().describe("Quantidade de questões que a prova dedica à Matéria (1 a 10.000)."),
  dificuldade: z.enum(DIFICULDADES).describe("Dificuldade da Matéria: facil, media ou dificil."),
});

const camposDoEstudo = {
  tipo: z.enum(TIPOS_DE_ESTUDO).describe("Tipo de estudo: Teoria, Exercícios, Revisão, Videoaula ou Leitura de lei."),
  duracaoMinutos: z.number().int().describe("Duração do estudo em minutos (1 a 1440, ou seja, até 24 horas)."),
  dia: z
    .string()
    .optional()
    .describe("Dia do estudo no formato AAAA-MM-DD (fuso de Brasília). Omitido = hoje; não pode estar no futuro."),
  questoes: z
    .number()
    .int()
    .nullable()
    .optional()
    .describe("Total de questões resolvidas (0 a 1000). Omita ou use null se não houve questões."),
  acertos: z
    .number()
    .int()
    .nullable()
    .optional()
    .describe("Acertos (de 0 até o total de questões). Só pode ser informado junto com questoes."),
  anotacao: z.string().nullable().optional().describe("Anotação livre (até 2000 caracteres)."),
  conteudoLivre: z
    .string()
    .nullable()
    .optional()
    .describe("Conteúdo livre estudado (até 200 caracteres). Não pode ser usado junto com topicoId."),
  topicoId: z
    .string()
    .nullable()
    .optional()
    .describe("Id de um Tópico da Matéria. Exclui conteudoLivre; com questões abaixo do mínimo do Ciclo, informe a nota."),
  nota: z
    .enum(NOTAS)
    .nullable()
    .optional()
    .describe("Nota da revisão: Errei, Difícil, Bom ou Fácil. Obrigatória com Tópico e questões abaixo do mínimo; troca a sugerida."),
};

/** Campos do estudo feitos pelo Cronômetro: a duração, a Matéria e o Tópico já vêm do Cronômetro. */
const camposDoEstudoPeloCronometro = {
  tipo: camposDoEstudo.tipo,
  questoes: camposDoEstudo.questoes,
  acertos: camposDoEstudo.acertos,
  anotacao: camposDoEstudo.anotacao,
  conteudoLivre: camposDoEstudo.conteudoLivre,
  nota: camposDoEstudo.nota,
};

export function criarServidorMcp({ db, usuarioId, agora = () => new Date() }: Opcoes): McpServer {
  const usuario: Usuario = { id: usuarioId };
  const servidor = new McpServer(
    { name: NOME_SERVIDOR_MCP, version: VERSAO_SERVIDOR_MCP },
    { instructions: INSTRUCOES_SERVIDOR_MCP, maxToolInputElements: 10_000 },
  );

  /* ---------------------------------------------------------------- leitura */

  servidor.registerTool(
    "resumo_hoje",
    {
      title: "Resumo da Hoje",
      description:
        "Resumo da página Hoje: Ciclos ativos com progresso, Etapas, Próxima etapa e Matérias; Ciclos arquivados; e indicadores do dia e da semana em Brasília.",
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async () =>
      executar(async () => {
        const home = await obterHome(db, usuario);
        return { indicadores: home.indicadores, ciclos: home.ciclos, arquivados: home.arquivados };
      }),
  );

  servidor.registerTool(
    "detalhe_ciclo",
    {
      title: "Detalhe do Ciclo",
      description:
        "Detalhe de um Ciclo do Usuário: Etapas com progresso, Matérias com progresso e contagem de Tópicos, Volta aberta, percentual e Próxima etapa.",
      inputSchema: z.object({ cicloId: id("Id do Ciclo.") }),
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async ({ cicloId }) => executar(() => obterCiclo(db, usuario, cicloId)),
  );

  servidor.registerTool(
    "listar_registros",
    {
      title: "Listar Registros de estudo",
      description:
        "Histórico de Registros de estudo do Usuário, do mais recente ao mais antigo, com filtros opcionais por Ciclo ou Matéria. Traz o total e se há mais páginas.",
      inputSchema: z.object({
        cicloId: z.string().optional().describe("Filtra pelos Registros de um Ciclo."),
        materiaId: z.string().optional().describe("Filtra pelos Registros de uma Matéria."),
        limite: z.number().int().min(1).max(100).optional().describe("Quantidade máxima de Registros (1 a 100; padrão 25)."),
      }),
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async ({ cicloId, materiaId, limite }) =>
      executar(() => listarRegistros(db, usuario, { cicloId, materiaId, limite })),
  );

  servidor.registerTool(
    "estatisticas",
    {
      title: "Estatísticas",
      description:
        "Estatísticas de estudo do Usuário: horas por Matéria, acerto por Matéria, total de questões e as últimas 8 semanas (segunda a domingo, em Brasília). Filtro opcional por Ciclo.",
      inputSchema: z.object({ cicloId: z.string().optional().describe("Restringe as estatísticas a um Ciclo do Usuário.") }),
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async ({ cicloId }) => executar(() => obterEstatisticas(db, usuario, { cicloId })),
  );

  servidor.registerTool(
    "listar_revisoes",
    {
      title: "Listar Revisões",
      description:
        "Revisões dos Ciclos ativos: vencidas (até hoje) e as dos próximos 7 dias, com dias de atraso, última nota e acerto. Filtros opcionais por Ciclo e limite de vencidas.",
      inputSchema: z.object({
        cicloId: z.string().optional().describe("Filtra por um Ciclo ativo; omitido = todos os Ciclos ativos."),
        limiteVencidas: z.number().int().min(0).max(500).optional().describe("Máximo de Revisões vencidas listadas (as mais atrasadas primeiro)."),
      }),
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async ({ cicloId, limiteVencidas }) => executar(() => listarRevisoes(db, usuario, { cicloId, limiteVencidas }, agora())),
  );

  servidor.registerTool(
    "obter_materia",
    {
      title: "Obter Matéria e Tópicos",
      description: "Matéria do Ciclo com a lista de Tópicos (estudado, quantidade de Registros e próxima Revisão) e os totais de estudados e Tópicos.",
      inputSchema: z.object({
        cicloId: id("Id do Ciclo."),
        materiaId: id("Id da Matéria."),
      }),
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async ({ cicloId, materiaId }) => executar(() => obterMateria(db, usuario, cicloId, materiaId)),
  );

  servidor.registerTool(
    "consultar_cronometro",
    {
      title: "Consultar Cronômetro",
      description:
        "Estado atual do Cronômetro do Usuário (no máximo um): Matéria, Tópico, segundos estudados, se está rodando, Meta do pomodoro e segundos ainda não registrados. Devolve cronometro null se não houver.",
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async () =>
      executar(async () => {
        const cronometro = await obterCronometro(db, usuario, agora());
        return {
          cronometro,
          naoRegistradoSegundos: cronometro ? Math.max(0, cronometro.segundos - cronometro.registradoSegundos) : 0,
        };
      }),
  );

  servidor.registerTool(
    "listar_voltas",
    {
      title: "Listar Voltas",
      description: "Voltas de um Ciclo, da maior (aberta) para a menor, com início e fim; a Volta 1 mostra a data de criação do Ciclo.",
      inputSchema: z.object({ cicloId: id("Id do Ciclo.") }),
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async ({ cicloId }) => executar(() => listarVoltas(db, usuario, cicloId)),
  );

  servidor.registerTool(
    "obter_faixas",
    {
      title: "Obter Faixas de acerto",
      description: "Faixas de acerto e Mínimo de questões de um Ciclo: limiares que convertem o percentual de acerto na Nota da revisão.",
      inputSchema: z.object({ cicloId: id("Id do Ciclo.") }),
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async ({ cicloId }) => executar(() => obterFaixas(db, usuario, cicloId)),
  );

  servidor.registerTool(
    "obter_configuracao",
    {
      title: "Obter Configuração",
      description: "Configurações do Usuário: modo padrão do botão Iniciar (metaPadraoMinutos 30, 50 ou null para Livre) e Descanso padrão em minutos.",
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async () => executar(() => obterConfiguracao(db, usuario)),
  );

  servidor.registerTool(
    "listar_materias_copiaveis",
    {
      title: "Listar Matérias copiáveis",
      description: "Matérias de outros Ciclos do Usuário (ativos e arquivados) que podem ser copiadas para um Ciclo, com carga somada das Etapas.",
      inputSchema: z.object({ cicloId: id("Id do Ciclo de destino.") }),
      annotations: anotacoes({ leitura: true, idempotente: true }),
    },
    async ({ cicloId }) => executar(() => listarMateriasCopiaveis(db, usuario, cicloId)),
  );

  /* ---------------------------------------------------------- Ciclos e Etapas */

  servidor.registerTool(
    "criar_ciclo",
    {
      title: "Criar Ciclo",
      description:
        "Cria um Ciclo com a Volta 1. Com matérias (nome, questões da prova e dificuldade), gera também a Sugestão de ciclo com as Etapas na duração informada. Sem matérias, cria o Ciclo vazio.",
      inputSchema: z.object({
        nome: z.string().describe("Nome do Ciclo, ex.: o concurso ou objetivo."),
        duracaoEtapaMinutos: z.number().int().optional().describe("Duração de cada Etapa sugerida, em minutos (padrão 60)."),
        materias: z.array(materiaDaSugestao).optional().describe("Matérias para a Sugestão de ciclo; opcional."),
      }),
      annotations: anotacoes({}),
    },
    async ({ nome, duracaoEtapaMinutos, materias }) => executar(() => criarCiclo(db, usuario, { nome, duracaoEtapaMinutos, materias })),
  );

  servidor.registerTool(
    "renomear_ciclo",
    {
      title: "Renomear Ciclo",
      description: "Muda o nome de um Ciclo ativo do Usuário. Ciclo arquivado precisa ser reativado antes.",
      inputSchema: z.object({ cicloId: id("Id do Ciclo."), nome: z.string().describe("Novo nome do Ciclo.") }),
      annotations: anotacoes({ idempotente: true }),
    },
    async ({ cicloId, nome }) => confirmar(() => renomearCiclo(db, usuario, cicloId, { nome })),
  );

  servidor.registerTool(
    "gerar_etapas",
    {
      title: "Gerar Etapas pela Sugestão de ciclo",
      description:
        "Refaz TODAS as Etapas de um Ciclo a partir das matérias informadas (nome do Ciclo, duração e matérias). Substitui as Etapas atuais; Matérias que saírem e ficarem sem uso são removidas, mas Registros, Tópicos e Cartões das mantidas são preservados. Pode fechar a Volta aberta.",
      inputSchema: z.object({
        cicloId: id("Id do Ciclo."),
        nome: z.string().describe("Nome do Ciclo (pode ser mantido ou alterado)."),
        duracaoEtapaMinutos: z.number().int().describe("Duração de cada Etapa em minutos."),
        materias: z.array(materiaDaSugestao).describe("Lista completa de Matérias da Sugestão de ciclo, com questões da prova e dificuldade."),
      }),
      annotations: anotacoes({ destrutiva: true }),
    },
    async ({ cicloId, nome, duracaoEtapaMinutos, materias }) =>
      executar(() => gerarEtapas(db, usuario, cicloId, { nome, duracaoEtapaMinutos, materias })),
  );

  servidor.registerTool(
    "adicionar_etapa",
    {
      title: "Adicionar Etapa",
      description:
        "Acrescenta uma Etapa ao fim do Ciclo. Reaproveita a Matéria do Ciclo com esse nome (sem diferenciar maiúsculas) ou cria uma nova. Pode fechar a Volta aberta.",
      inputSchema: z.object({
        cicloId: id("Id do Ciclo."),
        nome: z.string().describe("Nome da Matéria da Etapa."),
        cargaMinutos: z.number().int().describe("Carga horária da Etapa em minutos (maior que zero, até 10.000 horas)."),
      }),
      annotations: anotacoes({}),
    },
    async ({ cicloId, nome, cargaMinutos }) => executar(() => adicionarEtapa(db, usuario, cicloId, { nome, cargaMinutos })),
  );

  servidor.registerTool(
    "editar_etapa",
    {
      title: "Editar Etapa",
      description:
        "Muda a carga e a Matéria de uma Etapa. Se o nome mudar, aponta para a Matéria do Ciclo com esse nome (criada se não existir); a Matéria antiga sem uso é removida. Pode fechar a Volta aberta.",
      inputSchema: z.object({
        etapaId: id("Id da Etapa."),
        nome: z.string().describe("Nome da Matéria da Etapa."),
        cargaMinutos: z.number().int().describe("Nova carga horária da Etapa em minutos."),
      }),
      annotations: anotacoes({ idempotente: true }),
    },
    async ({ etapaId, nome, cargaMinutos }) =>
      executar(async () => ({ voltaFechada: await editarEtapa(db, usuario, etapaId, { nome, cargaMinutos }) })),
  );

  servidor.registerTool(
    "remover_etapa",
    {
      title: "Remover Etapa",
      description:
        "Remove uma Etapa do Ciclo. A Matéria só é removida se ficar sem Etapas, sem Registros e sem Tópicos; o histórico de estudo é preservado. Pode fechar a Volta aberta.",
      inputSchema: z.object({ etapaId: id("Id da Etapa.") }),
      annotations: anotacoes({ destrutiva: true }),
    },
    async ({ etapaId }) => executar(async () => ({ voltaFechada: await removerEtapa(db, usuario, etapaId) })),
  );

  servidor.registerTool(
    "reordenar_etapas",
    {
      title: "Reordenar Etapas",
      description: "Define a nova ordem das Etapas do Ciclo. A lista ids precisa conter exatamente todas as Etapas do Ciclo, sem repetição.",
      inputSchema: z.object({
        cicloId: id("Id do Ciclo."),
        ids: z.array(z.string()).describe("Ids de todas as Etapas do Ciclo na nova ordem (a primeira fica na posição 0)."),
      }),
      annotations: anotacoes({}),
    },
    async ({ cicloId, ids }) => confirmar(() => reordenarEtapas(db, usuario, cicloId, ids)),
  );

  servidor.registerTool(
    "reiniciar_volta",
    {
      title: "Reiniciar Volta",
      description:
        "Fecha a Volta aberta e abre a seguinte no mesmo instante; o histórico é mantido. Informe o número da Volta que você viu aberta: se ela já foi reiniciada, recusa em vez de fechar a Volta nova.",
      inputSchema: z.object({
        cicloId: id("Id do Ciclo."),
        numero: z.number().int().describe("Número da Volta aberta que está sendo reiniciada."),
      }),
      annotations: anotacoes({ destrutiva: true }),
    },
    async ({ cicloId, numero }) => executar(() => reiniciarVolta(db, usuario, cicloId, numero)),
  );

  servidor.registerTool(
    "arquivar_ciclo",
    {
      title: "Arquivar Ciclo",
      description:
        "Arquiva o Ciclo: sai da Hoje e das sugestões, o histórico e as Revisões ficam suspensos até reativar. Recusa se o Cronômetro estiver na Matéria desse Ciclo. Arquivar um Ciclo já arquivado não muda nada.",
      inputSchema: z.object({ cicloId: id("Id do Ciclo.") }),
      annotations: anotacoes({ idempotente: true }),
    },
    async ({ cicloId }) => confirmar(() => arquivarCiclo(db, usuario, cicloId)),
  );

  servidor.registerTool(
    "reativar_ciclo",
    {
      title: "Reativar Ciclo",
      description: "Devolve um Ciclo arquivado à Hoje, como estava. Reativar um Ciclo ativo não muda nada.",
      inputSchema: z.object({ cicloId: id("Id do Ciclo.") }),
      annotations: anotacoes({ idempotente: true }),
    },
    async ({ cicloId }) => confirmar(() => reativarCiclo(db, usuario, cicloId)),
  );

  servidor.registerTool(
    "copiar_materia",
    {
      title: "Copiar Matéria",
      description:
        "Cria no Ciclo de destino uma Matéria nova a partir de outra Matéria de outro Ciclo do Usuário: uma Etapa no fim com a carga informada, os Tópicos da origem (não estudados) e a Dificuldade. Registros, Cartões e questões da prova não vão; a origem não é alterada.",
      inputSchema: z.object({
        cicloId: id("Id do Ciclo de destino."),
        origemId: id("Id da Matéria de origem, de outro Ciclo do Usuário."),
        nome: z.string().describe("Nome da Matéria nova no destino."),
        cargaMinutos: z.number().int().describe("Carga horária da nova Etapa em minutos."),
      }),
      annotations: anotacoes({}),
    },
    async ({ cicloId, origemId, nome, cargaMinutos }) =>
      executar(() => copiarMateria(db, usuario, cicloId, { origemId, nome, cargaMinutos })),
  );

  servidor.registerTool(
    "salvar_faixas",
    {
      title: "Salvar Faixas de acerto",
      description:
        "Salva as Faixas de acerto e o Mínimo de questões de um Ciclo ativo. Limites inteiros de 1 a 100, cada um maior que o anterior; mínimo inteiro de 1 a 1000. Vale só para os Registros seguintes; notas já gravadas não mudam.",
      inputSchema: z.object({
        cicloId: id("Id do Ciclo."),
        erreiAte: z.number().int().describe("Abaixo deste percentual de acerto a nota é Errei."),
        dificilAte: z.number().int().describe("A partir de erreiAte e abaixo deste percentual a nota é Difícil."),
        bomAte: z.number().int().describe("A partir de dificilAte e abaixo deste percentual a nota é Bom; daqui em diante, Fácil."),
        minimo: z.number().int().describe("Mínimo de questões para a nota ser sugerida automaticamente (1 a 1000)."),
      }),
      annotations: anotacoes({ idempotente: true }),
    },
    async ({ cicloId, ...faixas }) => confirmar(() => salvarFaixas(db, usuario, cicloId, faixas)),
  );

  /* ---------------------------------------------------------------- Tópicos */

  servidor.registerTool(
    "criar_topico",
    {
      title: "Criar Tópico",
      description: "Cria um Tópico no fim da lista de uma Matéria de um Ciclo ativo. O nome é único na Matéria (sem diferenciar maiúsculas) e tem de 1 a 120 caracteres.",
      inputSchema: z.object({ materiaId: id("Id da Matéria."), nome: z.string().describe("Nome do Tópico.") }),
      annotations: anotacoes({}),
    },
    async ({ materiaId, nome }) => executar(() => criarTopico(db, usuario, materiaId, { nome })),
  );

  servidor.registerTool(
    "renomear_topico",
    {
      title: "Renomear Tópico",
      description: "Renomeia um Tópico de uma Matéria de Ciclo ativo; o nome não pode repetir outro Tópico da mesma Matéria.",
      inputSchema: z.object({ topicoId: id("Id do Tópico."), nome: z.string().describe("Novo nome do Tópico.") }),
      annotations: anotacoes({ idempotente: true }),
    },
    async ({ topicoId, nome }) => confirmar(() => renomearTopico(db, usuario, topicoId, { nome })),
  );

  servidor.registerTool(
    "excluir_topico",
    {
      title: "Excluir Tópico",
      description:
        "Exclui um Tópico de uma Matéria de Ciclo ativo. Os Registros de estudo do Tópico permanecem, mas perdem o vínculo com ele; o Cartão de revisão do Tópico deixa de existir. Não pode ser desfeito.",
      inputSchema: z.object({ topicoId: id("Id do Tópico.") }),
      annotations: anotacoes({ destrutiva: true }),
    },
    async ({ topicoId }) => confirmar(() => excluirTopico(db, usuario, topicoId)),
  );

  servidor.registerTool(
    "marcar_topico",
    {
      title: "Marcar Tópico como estudado",
      description:
        "Marca ou desmarca um Tópico como estudado (Tópico estudado é a marca manual do Usuário; Registros de estudo não marcam nem desmarcam).",
      inputSchema: z.object({ topicoId: id("Id do Tópico."), estudado: z.boolean().describe("true para marcar como estudado; false para desmarcar.") }),
      annotations: anotacoes({ idempotente: true }),
    },
    async ({ topicoId, estudado }) => confirmar(() => marcarTopico(db, usuario, topicoId, estudado)),
  );

  servidor.registerTool(
    "importar_topicos",
    {
      title: "Importar Tópicos",
      description:
        "Importa Tópicos em lote para uma Matéria de Ciclo ativo: um Tópico por linha do texto. Linhas vazias e repetidas (entre si e contra a Matéria) são ignoradas; máximo de 200 Tópicos distintos e 120 caracteres por linha.",
      inputSchema: z.object({ materiaId: id("Id da Matéria."), texto: z.string().describe("Linhas do texto, uma por Tópico.") }),
      annotations: anotacoes({}),
    },
    async ({ materiaId, texto }) => executar(() => importarTopicos(db, usuario, materiaId, { texto })),
  );

  /* -------------------------------------------------------------- Registros */

  servidor.registerTool(
    "registrar_estudo",
    {
      title: "Registrar estudo",
      description:
        "Registra um Registro de estudo em uma Matéria de Ciclo ativo, com data (padrão hoje), duração, tipo, questões/acertos, anotação e, opcionalmente, um Tópico ou conteúdo livre. Não mexe no Cronômetro; para registrar o tempo do Cronômetro use registrar_estudo_do_cronometro. Pode fechar a Volta aberta.",
      inputSchema: z.object({ materiaId: id("Id da Matéria."), ...camposDoEstudo }),
      annotations: anotacoes({}),
    },
    async ({ materiaId, ...dados }) => executar(() => registrarEstudo(db, usuario, materiaId, dados)),
  );

  servidor.registerTool(
    "editar_registro",
    {
      title: "Editar Registro de estudo",
      description:
        "Substitui os dados de um Registro de estudo existente, inclusive a Matéria: envie todos os campos do estudo novamente. Omitir dia mantém o dia atual; trocar para Matéria de Ciclo arquivado é recusado. Recalcula os Cartões dos Tópicos envolvidos.",
      inputSchema: z.object({ registroId: id("Id do Registro."), materiaId: id("Id da Matéria."), ...camposDoEstudo }),
      annotations: anotacoes({ idempotente: true }),
    },
    async ({ registroId, materiaId, ...dados }) => executar(() => editarRegistro(db, usuario, registroId, materiaId, dados)),
  );

  servidor.registerTool(
    "excluir_registro",
    {
      title: "Excluir Registro de estudo",
      description: "Exclui definitivamente um Registro de estudo e recalcula o Cartão de revisão do Tópico dele. Não pode ser desfeito.",
      inputSchema: z.object({ registroId: id("Id do Registro.") }),
      annotations: anotacoes({ destrutiva: true }),
    },
    async ({ registroId }) => confirmar(() => excluirRegistro(db, usuario, registroId)),
  );

  /* -------------------------------------------------------------- Cronômetro */

  servidor.registerTool(
    "iniciar_cronometro",
    {
      title: "Iniciar Cronômetro",
      description:
        "Inicia o Cronômetro do Usuário (único) em uma Matéria de Ciclo ativo, opcionalmente com um Tópico dela e uma Meta de pomodoro (30 ou 50 minutos; omita ou use null para Livre). Recusa se já existir um Cronômetro.",
      inputSchema: z.object({
        materiaId: id("Id da Matéria."),
        topicoId: z.string().nullable().optional().describe("Id de um Tópico da Matéria para a Revisão; opcional."),
        metaMinutos: z.number().int().nullable().optional().describe("Meta do pomodoro em minutos: 30, 50 ou null para o modo Livre."),
      }),
      annotations: anotacoes({}),
    },
    async ({ materiaId, topicoId, metaMinutos }) =>
      executar(async () => {
        const momento = agora();
        await iniciarCronometro(db, usuario, materiaId, momento, topicoId ?? null, metaMinutos ?? null);
        return { ok: true, cronometro: await obterCronometro(db, usuario, momento) };
      }),
  );

  servidor.registerTool(
    "pausar_cronometro",
    {
      title: "Pausar Cronômetro",
      description: "Pausa o Cronômetro do Usuário, guardando o tempo estudado. Pausar um Cronômetro já pausado não muda nada; sem Cronômetro, devolve erro.",
      annotations: anotacoes({ idempotente: true }),
    },
    async () =>
      executar(async () => {
        const momento = agora();
        await pausarCronometro(db, usuario, momento);
        return { ok: true, cronometro: await obterCronometro(db, usuario, momento) };
      }),
  );

  servidor.registerTool(
    "retomar_cronometro",
    {
      title: "Retomar Cronômetro",
      description: "Retoma um Cronômetro pausado do Usuário. Retomar um Cronômetro já rodando não muda nada; sem Cronômetro, devolve erro.",
      annotations: anotacoes({ idempotente: true }),
    },
    async () =>
      executar(async () => {
        const momento = agora();
        await retomarCronometro(db, usuario, momento);
        return { ok: true, cronometro: await obterCronometro(db, usuario, momento) };
      }),
  );

  servidor.registerTool(
    "descartar_cronometro",
    {
      title: "Descartar Cronômetro",
      description: "Descarta o Cronômetro do Usuário sem registrar nada. O tempo ainda não registrado é perdido; não pode ser desfeito.",
      annotations: anotacoes({ destrutiva: true }),
    },
    async () => confirmar(() => descartarCronometro(db, usuario)),
  );

  servidor.registerTool(
    "registrar_estudo_do_cronometro",
    {
      title: "Registrar estudo pelo Cronômetro",
      description:
        "Registra o trecho ainda não registrado do Cronômetro na Matéria e no Tópico dele, com a duração calculada pelo próprio Cronômetro. modo 'continuar' mantém o Cronômetro rodando (Registrar e continuar); modo 'parar' encerra o Cronômetro ao salvar. A gravação do Registro e a mudança do Cronômetro acontecem na mesma transação: se o tempo já tiver sido registrado em outro lugar, recusa sem duplicar. Se 'parar' não tiver tempo novo a registrar, o Cronômetro é encerrado e nenhum Registro é criado.",
      inputSchema: z.object({
        modo: z.enum(["continuar", "parar"]).describe("'continuar' mantém o Cronômetro rodando; 'parar' encerra o Cronômetro ao salvar."),
        ...camposDoEstudoPeloCronometro,
      }),
      annotations: anotacoes({}),
    },
    async ({ modo, ...dados }) =>
      executar(async () => {
        const momento = agora();
        const ativo = await obterCronometro(db, usuario, momento);
        if (!ativo) throw new NaoEncontradoError("Cronômetro");
        const naoRegistrado = ativo.segundos - ativo.registradoSegundos;
        // Sem 1 minuto novo não há Registro; com Registros parciais e "parar", o Cronômetro só é encerrado abaixo.
        if (naoRegistrado < TRECHO_MINIMO_SEGUNDOS && (modo === "continuar" || ativo.registradoSegundos === 0)) {
          throw new ValidacaoError("Ainda não há 1 minuto para registrar.");
        }
        // Valida antes de qualquer escrita: um erro de negócio não deixa o Cronômetro pausado à toa.
        validar({ ...dados, topicoId: ativo.topicoId, duracaoMinutos: minutosDoTrecho(ativo.registradoSegundos, ativo.segundos).minutos });

        // "Parar" sem tempo novo depois de Registros parciais só encerra o Cronômetro, sem criar Registro.
        if (modo === "parar" && naoRegistrado < TRECHO_MINIMO_SEGUNDOS) {
          const parado = await pararCronometro(db, usuario, momento);
          if (!parado) {
            return {
              id: null,
              materia: null,
              ciclo: null,
              voltaFechada: null,
              cronometro: "parado",
              mensagem: "Cronômetro parado. Todo o tempo já estava registrado.",
            };
          }
        }

        // O trecho vai inteiro para a transação de registrarEstudo: ela grava o Registro, avança ou encerra
        // o Cronômetro e só então confirma. Erro de negócio (nota ausente, por exemplo) faz rollback e
        // deixa o Cronômetro como estava, em vez de pausá-lo antes de descobrir o erro.
        const trecho = { modo, desde: ativo.registradoSegundos, ate: ativo.segundos, inicio: ativo.iniciadoEm.getTime() };
        const resultado = await registrarEstudo(
          db,
          usuario,
          ativo.materiaId,
          { ...dados, topicoId: ativo.topicoId, duracaoMinutos: minutosDoTrecho(trecho.desde, trecho.ate).minutos },
          { agora: momento, cronometro: trecho },
        );
        return { ...resultado, cronometro: modo === "continuar" ? "continua" : "parado" };
      }),
  );

  /* ------------------------------------------------------------ Configuração */

  servidor.registerTool(
    "salvar_configuracao",
    {
      title: "Salvar Configuração",
      description:
        "Salva as Configurações do Usuário: modo padrão do botão Iniciar (metaPadraoMinutos 30, 50 ou null para Livre) e/ou Descanso padrão (5 a 10 minutos). Envie ao menos um dos campos.",
      inputSchema: z.object({
        metaPadraoMinutos: z.number().int().nullable().optional().describe("Meta padrão do pomodoro: 30, 50 ou null para Livre."),
        descansoPadraoMinutos: z.number().int().optional().describe("Duração padrão do Descanso, em minutos (5 a 10)."),
      }),
      annotations: anotacoes({ idempotente: true }),
    },
    async ({ metaPadraoMinutos, descansoPadraoMinutos }) =>
      executar(async () => {
        if (metaPadraoMinutos === undefined && descansoPadraoMinutos === undefined) {
          throw new ValidacaoError("Informe ao menos uma configuração para salvar.");
        }
        // Valida os dois antes de gravar: um valor inválido não deixa o outro salvo pela metade.
        if (metaPadraoMinutos !== undefined) validarMeta(metaPadraoMinutos);
        if (descansoPadraoMinutos !== undefined) validarDescanso(descansoPadraoMinutos);
        if (metaPadraoMinutos !== undefined) await salvarMetaPadrao(db, usuario, metaPadraoMinutos);
        if (descansoPadraoMinutos !== undefined) await salvarDescansoPadrao(db, usuario, descansoPadraoMinutos);
        return obterConfiguracao(db, usuario);
      }),
  );

  return servidor;
}
