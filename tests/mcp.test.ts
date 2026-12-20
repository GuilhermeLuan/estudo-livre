import { createServer } from "node:http";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { responderMcp } from "@/app/api/mcp/responder";
import { iniciarCronometro } from "@/casos-de-uso";
import { criarTokenMcp, revogarTokenMcp } from "@/mcp/tokens";
import { bancoDeTeste, cadastrar, limparBanco } from "./apoio";

const db = bancoDeTeste();
beforeEach(() => limparBanco(db));
afterAll(() => db.$client.end());

const TOKEN_INVALIDO = `el_mcp_${"x".repeat(43)}`;

const FERRAMENTAS_DE_LEITURA = [
  "resumo_hoje",
  "detalhe_ciclo",
  "listar_registros",
  "estatisticas",
  "listar_revisoes",
  "obter_materia",
  "consultar_cronometro",
  "listar_voltas",
  "obter_faixas",
  "obter_configuracao",
  "listar_materias_copiaveis",
];

const FERRAMENTAS_DE_ESCRITA = [
  "criar_ciclo",
  "renomear_ciclo",
  "gerar_etapas",
  "adicionar_etapa",
  "editar_etapa",
  "remover_etapa",
  "reordenar_etapas",
  "reiniciar_volta",
  "arquivar_ciclo",
  "reativar_ciclo",
  "copiar_materia",
  "salvar_faixas",
  "criar_topico",
  "renomear_topico",
  "excluir_topico",
  "marcar_topico",
  "importar_topicos",
  "registrar_estudo",
  "editar_registro",
  "excluir_registro",
  "iniciar_cronometro",
  "pausar_cronometro",
  "retomar_cronometro",
  "descartar_cronometro",
  "registrar_estudo_do_cronometro",
  "salvar_configuracao",
];

const TODAS_AS_FERRAMENTAS = [...FERRAMENTAS_DE_LEITURA, ...FERRAMENTAS_DE_ESCRITA].sort();

type CorpoJsonRpc = { jsonrpc: "2.0"; id: number; method: string; params?: Record<string, unknown> };

function requisicaoMcp(corpo: CorpoJsonRpc | null, authorization?: string | null, init: { method?: string; headers?: Record<string, string> } = {}) {
  const headers = new Headers(init.headers);
  headers.set("accept", "application/json, text/event-stream");
  if (corpo) headers.set("content-type", "application/json");
  if (authorization !== undefined && authorization !== null) headers.set("authorization", authorization);
  return new Request("http://teste.local/api/mcp", {
    method: init.method ?? "POST",
    headers,
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
}

const corpoToolsList: CorpoJsonRpc = { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} };

async function conectar(token: string, opcoes: { moderno?: boolean } = {}) {
  const client = new Client(
    { name: "teste-mcp", version: "1.0.0" },
    opcoes.moderno ? { versionNegotiation: { mode: "auto" } } : undefined,
  );
  const transport = new StreamableHTTPClientTransport(new URL("http://teste.local/api/mcp"), {
    fetch: (url, init) => responderMcp(db, new Request(url, init)),
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  await client.connect(transport);
  return { client, transport };
}

type RespostaDeFerramenta = { isError: boolean; texto: string; dados: any };

async function chamar(client: Client, nome: string, argumentos: Record<string, unknown> = {}): Promise<RespostaDeFerramenta> {
  const resultado = await client.callTool({ name: nome, arguments: argumentos });
  const texto = resultado.content
    .filter((bloco) => bloco.type === "text")
    .map((bloco) => bloco.text)
    .join("\n");
  let dados: unknown = null;
  if (!resultado.isError) {
    try {
      dados = JSON.parse(texto);
    } catch {
      dados = null;
    }
  }
  return { isError: resultado.isError === true, texto, dados };
}

/** Sobe um servidor HTTP de verdade em 127.0.0.1 (porta efêmera) que delega para o mesmo handler da rota. */
async function servidorHttpReal() {
  let porta = 0;
  const semRepasse = new Set(["connection", "content-length", "transfer-encoding", "host", "keep-alive"]);
  const servidor = createServer(async (req, res) => {
    try {
      const pedacos: Buffer[] = [];
      for await (const pedaco of req) pedacos.push(pedaco as Buffer);
      const headers = new Headers();
      for (const [chave, valor] of Object.entries(req.headers)) {
        if (semRepasse.has(chave) || valor === undefined) continue;
        headers.set(chave, Array.isArray(valor) ? valor.join(", ") : valor);
      }
      const corpo = Buffer.concat(pedacos);
      const request = new Request(`http://127.0.0.1:${porta}${req.url ?? "/api/mcp"}`, {
        method: req.method,
        headers,
        body: req.method === "GET" || req.method === "HEAD" ? undefined : corpo,
      });
      const resposta = await responderMcp(db, request);
      res.statusCode = resposta.status;
      resposta.headers.forEach((valor, chave) => {
        if (!semRepasse.has(chave)) res.setHeader(chave, valor);
      });
      res.end(Buffer.from(await resposta.arrayBuffer()));
    } catch (erro) {
      res.statusCode = 500;
      res.end(String(erro));
    }
  });
  await new Promise<void>((resolve) => servidor.listen(0, "127.0.0.1", resolve));
  const endereco = servidor.address();
  porta = typeof endereco === "object" && endereco ? endereco.port : 0;
  return {
    url: new URL(`http://127.0.0.1:${porta}/api/mcp`),
    fechar: () => new Promise<void>((resolve) => servidor.close(() => resolve())),
  };
}

async function prepararCliente(email = "ana@exemplo.com") {
  const usuario = await cadastrar(db, email);
  const criado = await criarTokenMcp(db, usuario, { nome: "Testes" });
  const { client } = await conectar(criado.token);
  return { usuario, token: criado.token, tokenId: criado.id, client };
}

describe("POST /api/mcp: autenticação", () => {
  it("responde 401 em JSON, sem redirecionar, sem token, com token inválido, Basic ou revogado", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const criado = await criarTokenMcp(db, ana, { nome: "Notebook" });

    const casos: { rotulo: string; authorization: string | null }[] = [
      { rotulo: "sem Authorization", authorization: null },
      { rotulo: "Bearer vazio", authorization: "Bearer " },
      { rotulo: "token inválido", authorization: `Bearer ${TOKEN_INVALIDO}` },
      { rotulo: "esquema Basic", authorization: `Basic ${Buffer.from("ana:senha").toString("base64")}` },
      { rotulo: "token sem prefixo", authorization: "Bearer token-qualquer" },
    ];
    for (const caso of casos) {
      const resposta = await responderMcp(db, requisicaoMcp(corpoToolsList, caso.authorization));
      expect(resposta.status, caso.rotulo).toBe(401);
      expect(resposta.headers.get("content-type")).toContain("application/json");
      expect(resposta.headers.get("cache-control")).toBe("no-store");
      expect(resposta.headers.get("www-authenticate")).toContain("Bearer");
      expect(resposta.headers.get("location")).toBeNull();
      expect(await resposta.json()).toEqual({ erro: "Token de acesso inválido ou ausente." });
    }

    const semTokenGet = await responderMcp(db, requisicaoMcp(null, null, { method: "GET" }));
    expect(semTokenGet.status).toBe(401);

    // Token válido funciona antes de revogar e para de funcionar depois.
    const valido = await responderMcp(db, requisicaoMcp(corpoToolsList, `Bearer ${criado.token}`));
    expect(valido.status).toBe(200);
    expect(valido.headers.get("cache-control")).toBe("no-store");
    await revogarTokenMcp(db, ana, criado.id);
    const revogado = await responderMcp(db, requisicaoMcp(corpoToolsList, `Bearer ${criado.token}`));
    expect(revogado.status).toBe(401);
  });

  it("token válido inicializa e lista ferramentas nos protocolos moderno (2026-07-28) e legado (2025)", async () => {
    const { token, client: legado } = await prepararCliente();
    try {
      const { tools } = await legado.listTools();
      expect(tools.map((t) => t.name).sort()).toEqual(TODAS_AS_FERRAMENTAS);
      expect(tools).toHaveLength(37);
      for (const ferramenta of tools) {
        expect(ferramenta.description, ferramenta.name).toBeTruthy();
        expect(ferramenta.inputSchema?.type, ferramenta.name).toBe("object");
      }
      const resumo = tools.find((t) => t.name === "resumo_hoje")!;
      expect(resumo.annotations).toMatchObject({ readOnlyHint: true, destructiveHint: false, openWorldHint: false });
      const excluir = tools.find((t) => t.name === "excluir_registro")!;
      expect(excluir.annotations).toMatchObject({ readOnlyHint: false, destructiveHint: true });
      expect(excluir.description).toContain("Exclui definitivamente");
    } finally {
      await legado.close();
    }

    const { client: moderno } = await conectar(token, { moderno: true });
    try {
      const { tools } = await moderno.listTools();
      expect(tools.map((t) => t.name).sort()).toEqual(TODAS_AS_FERRAMENTAS);
      const resposta = await chamar(moderno, "obter_configuracao");
      expect(resposta.isError).toBe(false);
      expect(resposta.dados).toEqual({ metaPadraoMinutos: null, descansoPadraoMinutos: 5 });
    } finally {
      await moderno.close();
    }

    const getAutenticado = await responderMcp(db, requisicaoMcp(null, `Bearer ${token}`, { method: "GET" }));
    expect(getAutenticado.status).toBe(405);
  });
});

describe("MCP por HTTP real: Authorization Bearer, sem sessão, protocolos moderno e legado", () => {
  it("conecta à URL /api/mcp com o cliente MCP oficial e lista/chama ferramentas", async () => {
    const { token } = await prepararCliente();
    const http = await servidorHttpReal();
    try {
      const semToken = await fetch(http.url, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
        body: JSON.stringify(corpoToolsList),
      });
      expect(semToken.status).toBe(401);
      expect(await semToken.json()).toEqual({ erro: "Token de acesso inválido ou ausente." });

      for (const moderno of [false, true]) {
        const client = new Client(
          { name: "teste-http-real", version: "1.0.0" },
          moderno ? { versionNegotiation: { mode: "auto" } } : undefined,
        );
        const transport = new StreamableHTTPClientTransport(http.url, {
          requestInit: { headers: { Authorization: `Bearer ${token}` } },
        });
        await client.connect(transport);
        try {
          const { tools } = await client.listTools();
          expect(tools).toHaveLength(37);
          expect(tools.map((t) => t.name)).toContain("registrar_estudo");
          const resposta = await chamar(client, "obter_configuracao");
          expect(resposta.isError).toBe(false);
          expect(resposta.dados).toEqual({ metaPadraoMinutos: null, descansoPadraoMinutos: 5 });
        } finally {
          await client.close();
        }
      }
    } finally {
      await http.fechar();
    }
  });
});

describe("MCP: leitura e escrita de ponta a ponta pelo cliente", () => {
  it("cobre Ciclo, Etapas, Tópicos, Faixas, Registros, Estatísticas, Revisões, Voltas, Cópia e Configuração", async () => {
    const { client } = await prepararCliente();
    try {
      const ciclo = await chamar(client, "criar_ciclo", { nome: "TRT" });
      expect(ciclo.isError).toBe(false);
      const cicloId = ciclo.dados.id as string;

      expect((await chamar(client, "renomear_ciclo", { cicloId, nome: "TRT 2026" })).isError).toBe(false);

      const etapa1 = await chamar(client, "adicionar_etapa", { cicloId, nome: "Direito do Trabalho", cargaMinutos: 120 });
      expect(etapa1.dados).toMatchObject({ voltaFechada: null });
      const etapa2 = await chamar(client, "adicionar_etapa", { cicloId, nome: "Português", cargaMinutos: 60 });
      const materiaId = etapa1.dados.materiaId as string;

      let detalhe = await chamar(client, "detalhe_ciclo", { cicloId });
      expect(detalhe.dados).toMatchObject({ id: cicloId, nome: "TRT 2026", arquivado: false, percentual: 0, proximaEtapaId: etapa1.dados.id });
      expect(detalhe.dados.etapas.map((e: { id: string }) => e.id)).toEqual([etapa1.dados.id, etapa2.dados.id]);
      expect(detalhe.dados.volta).toMatchObject({ numero: 1 });

      expect((await chamar(client, "reordenar_etapas", { cicloId, ids: [etapa2.dados.id, etapa1.dados.id] })).isError).toBe(false);
      detalhe = await chamar(client, "detalhe_ciclo", { cicloId });
      expect(detalhe.dados.etapas.map((e: { id: string }) => e.id)).toEqual([etapa2.dados.id, etapa1.dados.id]);
      expect(detalhe.dados.etapas[0].posicao).toBe(0);

      const topico1 = await chamar(client, "criar_topico", { materiaId, nome: "CLT" });
      const topico2 = await chamar(client, "criar_topico", { materiaId, nome: "LGPD" });
      expect((await chamar(client, "renomear_topico", { topicoId: topico2.dados.id, nome: "Lei 13.709" })).isError).toBe(false);
      expect((await chamar(client, "marcar_topico", { topicoId: topico1.dados.id, estudado: true })).isError).toBe(false);
      const importados = await chamar(client, "importar_topicos", { materiaId, texto: "CLT\nConstituição\n\nConstituição" });
      expect(importados.dados).toEqual({ importados: 1, ignorados: 2 });

      let materia = await chamar(client, "obter_materia", { cicloId, materiaId });
      expect(materia.dados.topicos).toHaveLength(3);
      expect(materia.dados.estudados).toBe(1);
      expect(materia.dados.topicos.find((t: { nome: string }) => t.nome === "Constituição")).toMatchObject({ estudado: false, registros: 0 });

      expect((await chamar(client, "obter_faixas", { cicloId })).dados).toEqual({ erreiAte: 60, dificilAte: 75, bomAte: 90, minimo: 5 });
      expect((await chamar(client, "salvar_faixas", { cicloId, erreiAte: 50, dificilAte: 70, bomAte: 85, minimo: 4 })).isError).toBe(false);
      expect((await chamar(client, "obter_faixas", { cicloId })).dados).toEqual({ erreiAte: 50, dificilAte: 70, bomAte: 85, minimo: 4 });

      const registro = await chamar(client, "registrar_estudo", {
        materiaId,
        tipo: "Exercícios",
        duracaoMinutos: 45,
        questoes: 10,
        acertos: 9,
        anotacao: "CLT",
        topicoId: topico1.dados.id,
      });
      expect(registro.isError).toBe(false);
      expect(registro.dados).toMatchObject({ materia: "Direito do Trabalho", ciclo: "TRT 2026", voltaFechada: null });
      const registroId = registro.dados.id as string;

      const lista = await chamar(client, "listar_registros", { cicloId });
      expect(lista.dados.total).toBe(1);
      expect(lista.dados.registros[0]).toMatchObject({ id: registroId, tipo: "Exercícios", duracaoMinutos: 45, nota: "Fácil", topico: "CLT" });
      expect(lista.dados.registros[0].dia).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      const hoje = await chamar(client, "resumo_hoje");
      expect(hoje.dados.indicadores.hojeMinutos).toBe(45);
      expect(hoje.dados.indicadores.questoesHoje).toBe(10);
      expect(hoje.dados.ciclos.find((c: { id: string }) => c.id === cicloId)).toMatchObject({ nome: "TRT 2026", percentual: 25, faltaMinutos: 135, volta: 1 });

      const estat = await chamar(client, "estatisticas", { cicloId });
      expect(estat.dados.totalQuestoes).toBe(10);
      expect(estat.dados.horasPorMateria).toHaveLength(2);
      expect(estat.dados.acertoPorMateria).toEqual([
        expect.objectContaining({ nome: "Direito do Trabalho", questoes: 10, acertos: 9, percentual: 90 }),
      ]);

      const revisoes = await chamar(client, "listar_revisoes", {});
      expect(revisoes.dados.ciclos).toEqual([{ id: cicloId, nome: "TRT 2026" }]);
      expect(revisoes.dados.filtro).toBeNull();

      const editado = await chamar(client, "editar_registro", {
        registroId,
        materiaId,
        tipo: "Teoria",
        duracaoMinutos: 60,
        questoes: 10,
        acertos: 10,
        anotacao: "editado",
        topicoId: topico1.dados.id,
      });
      expect(editado.isError).toBe(false);
      expect((await chamar(client, "listar_registros", { cicloId })).dados.registros[0]).toMatchObject({
        id: registroId,
        tipo: "Teoria",
        duracaoMinutos: 60,
        nota: "Fácil",
        anotacao: "editado",
      });

      expect((await chamar(client, "editar_etapa", { etapaId: etapa2.dados.id, nome: "Língua Portuguesa", cargaMinutos: 90 })).isError).toBe(false);

      let voltas = await chamar(client, "listar_voltas", { cicloId });
      expect(voltas.dados).toHaveLength(1);
      expect(voltas.dados[0]).toMatchObject({ numero: 1, fim: null });
      expect((await chamar(client, "reiniciar_volta", { cicloId, numero: 1 })).dados).toEqual({ numero: 2 });
      expect((await chamar(client, "reiniciar_volta", { cicloId, numero: 1 })).isError).toBe(true);
      voltas = await chamar(client, "listar_voltas", { cicloId });
      expect(voltas.dados.map((v: { numero: number }) => v.numero)).toEqual([2, 1]);

      expect((await chamar(client, "obter_configuracao")).dados).toEqual({ metaPadraoMinutos: null, descansoPadraoMinutos: 5 });
      expect((await chamar(client, "salvar_configuracao", { metaPadraoMinutos: 50, descansoPadraoMinutos: 7 })).dados).toEqual({
        metaPadraoMinutos: 50,
        descansoPadraoMinutos: 7,
      });

      // Segundo Ciclo: criar com Sugestão de ciclo, copiar Matéria, gerar Etapas, arquivar e reativar.
      const ciclo2 = await chamar(client, "criar_ciclo", {
        nome: "Outro",
        materias: [{ nome: "Direito do Trabalho", questoesDaProva: 20, dificuldade: "dificil" }],
      });
      expect(ciclo2.isError).toBe(false);
      const ciclo2Id = ciclo2.dados.id as string;
      const detalhe2 = await chamar(client, "detalhe_ciclo", { cicloId: ciclo2Id });
      expect(detalhe2.dados.etapas).toHaveLength(1);
      expect(detalhe2.dados.materias[0].nome).toBe("Direito do Trabalho");

      const copiaveis = await chamar(client, "listar_materias_copiaveis", { cicloId: ciclo2Id });
      expect(copiaveis.dados.some((m: { id: string }) => m.id === materiaId)).toBe(true);
      const copia = await chamar(client, "copiar_materia", { cicloId: ciclo2Id, origemId: materiaId, nome: "Trabalho copiado", cargaMinutos: 30 });
      expect(copia.isError).toBe(false);
      const materiaCopia = await chamar(client, "obter_materia", { cicloId: ciclo2Id, materiaId: copia.dados.materiaId });
      expect(materiaCopia.dados.topicos.map((t: { nome: string }) => t.nome).sort()).toEqual(["CLT", "Constituição", "Lei 13.709"]);
      expect(materiaCopia.dados.topicos.every((t: { estudado: boolean }) => !t.estudado)).toBe(true);

      const gerado = await chamar(client, "gerar_etapas", {
        cicloId: ciclo2Id,
        nome: "Outro 2",
        duracaoEtapaMinutos: 30,
        materias: [{ nome: "Português", questoesDaProva: 10, dificuldade: "facil" }],
      });
      expect(gerado.isError).toBe(false);
      const depoisDeGerar = await chamar(client, "detalhe_ciclo", { cicloId: ciclo2Id });
      expect(depoisDeGerar.dados.nome).toBe("Outro 2");
      expect(depoisDeGerar.dados.etapas.some((e: { nome: string }) => e.nome === "Português")).toBe(true);

      expect((await chamar(client, "arquivar_ciclo", { cicloId: ciclo2Id })).isError).toBe(false);
      expect((await chamar(client, "detalhe_ciclo", { cicloId: ciclo2Id })).dados.arquivado).toBe(true);
      expect((await chamar(client, "reativar_ciclo", { cicloId: ciclo2Id })).isError).toBe(false);
      expect((await chamar(client, "detalhe_ciclo", { cicloId: ciclo2Id })).dados.arquivado).toBe(false);

      expect((await chamar(client, "excluir_topico", { topicoId: topico2.dados.id })).isError).toBe(false);
      materia = await chamar(client, "obter_materia", { cicloId, materiaId });
      expect(materia.dados.topicos.map((t: { nome: string }) => t.nome).sort()).toEqual(["CLT", "Constituição"]);

      expect((await chamar(client, "remover_etapa", { etapaId: etapa2.dados.id })).isError).toBe(false);
      expect((await chamar(client, "excluir_registro", { registroId })).isError).toBe(false);
      expect((await chamar(client, "listar_registros", { cicloId })).dados.total).toBe(0);
    } finally {
      await client.close();
    }
  });

  it("Cronômetro: iniciar, pausar, retomar, descartar e registrar atomicamente (continuar e parar)", async () => {
    const { usuario, client } = await prepararCliente();
    try {
      const ciclo = await chamar(client, "criar_ciclo", {
        nome: "Estudo",
        materias: [{ nome: "Matemática", questoesDaProva: 10, dificuldade: "media" }],
      });
      const cicloId = ciclo.dados.id as string;
      const detalhe = await chamar(client, "detalhe_ciclo", { cicloId });
      const materiaId = detalhe.dados.materias[0].id as string;
      const topico = await chamar(client, "criar_topico", { materiaId, nome: "Frações" });
      const topicoId = topico.dados.id as string;

      const iniciado = await chamar(client, "iniciar_cronometro", { materiaId, topicoId, metaMinutos: 30 });
      expect(iniciado.isError).toBe(false);
      expect(iniciado.dados.cronometro).toMatchObject({ materiaId, topicoId, rodando: true, metaMinutos: 30 });
      expect((await chamar(client, "iniciar_cronometro", { materiaId })).texto).toBe(
        "Já existe um cronômetro rodando. Pare ou descarte antes de iniciar outro.",
      );
      // Sem 1 minuto, registrar (continuar ou parar) recusa sem pausar nem encerrar o Cronômetro.
      expect(await chamar(client, "registrar_estudo_do_cronometro", { modo: "continuar", tipo: "Teoria" })).toMatchObject({
        isError: true,
        texto: "Ainda não há 1 minuto para registrar.",
      });
      expect(await chamar(client, "registrar_estudo_do_cronometro", { modo: "parar", tipo: "Teoria" })).toMatchObject({
        isError: true,
        texto: "Ainda não há 1 minuto para registrar.",
      });
      expect((await chamar(client, "consultar_cronometro")).dados.cronometro.rodando).toBe(true);
      expect((await chamar(client, "pausar_cronometro")).dados.cronometro.rodando).toBe(false);
      expect((await chamar(client, "retomar_cronometro")).dados.cronometro.rodando).toBe(true);
      expect((await chamar(client, "descartar_cronometro")).dados).toEqual({ ok: true });
      expect((await chamar(client, "consultar_cronometro")).dados).toEqual({ cronometro: null, naoRegistradoSegundos: 0 });
      expect((await chamar(client, "descartar_cronometro")).isError).toBe(true);

      // Cronômetro iniciado há 10 minutos (via caso de uso) para exercitar o registro pelo MCP sem esperar.
      await iniciarCronometro(db, usuario, materiaId, new Date(Date.now() - 10 * 60_000), topicoId, 50);

      // Erro de negócio no modo "parar" não pode pausar nem criar Registro.
      const invalido = await chamar(client, "registrar_estudo_do_cronometro", { modo: "parar", tipo: "Teoria", questoes: 2, acertos: 5 });
      expect(invalido.isError).toBe(true);
      expect(invalido.texto).toBe("Os acertos não podem passar do total de questões.");
      const depoisDoErro = await chamar(client, "consultar_cronometro");
      expect(depoisDoErro.dados.cronometro.rodando).toBe(true);
      expect((await chamar(client, "listar_registros", { cicloId })).dados.total).toBe(0);

      // Registrar e continuar: cria o Registro de ~10 min e mantém o Cronômetro rodando.
      const continuar = await chamar(client, "registrar_estudo_do_cronometro", {
        modo: "continuar",
        tipo: "Teoria",
        questoes: 10,
        acertos: 8,
        anotacao: "Frações",
      });
      expect(continuar.isError).toBe(false);
      expect(continuar.dados).toMatchObject({ materia: "Matemática", ciclo: "Estudo", cronometro: "continua", voltaFechada: null });
      const primeiroRegistro = continuar.dados.id as string;
      const aposContinuar = await chamar(client, "consultar_cronometro");
      expect(aposContinuar.dados.cronometro.rodando).toBe(true);
      expect(aposContinuar.dados.cronometro.registradoSegundos).toBeGreaterThanOrEqual(580);
      const primeiro = (await chamar(client, "listar_registros", { cicloId })).dados.registros[0];
      expect(primeiro).toMatchObject({ id: primeiroRegistro, duracaoMinutos: 10, topico: "Frações", tipo: "Teoria" });

      // Sem 1 minuto novo, "continuar" recusa sem duplicar.
      const cedo = await chamar(client, "registrar_estudo_do_cronometro", { modo: "continuar", tipo: "Teoria" });
      expect(cedo.isError).toBe(true);
      expect(cedo.texto).toBe("Ainda não há 1 minuto para registrar.");
      expect((await chamar(client, "listar_registros", { cicloId })).dados.total).toBe(1);

      // "Parar" sem tempo novo encerra o Cronômetro e não cria Registro.
      const pararSemTempo = await chamar(client, "registrar_estudo_do_cronometro", { modo: "parar", tipo: "Teoria" });
      expect(pararSemTempo.isError).toBe(false);
      expect(pararSemTempo.dados).toMatchObject({ id: null, cronometro: "parado", voltaFechada: null });
      expect((await chamar(client, "consultar_cronometro")).dados.cronometro).toBeNull();
      expect((await chamar(client, "listar_registros", { cicloId })).dados.total).toBe(1);

      // "Parar" com 5 minutos novos cria o Registro e encerra o Cronômetro.
      await iniciarCronometro(db, usuario, materiaId, new Date(Date.now() - 5 * 60_000), null, null);
      const parar = await chamar(client, "registrar_estudo_do_cronometro", { modo: "parar", tipo: "Exercícios", questoes: 5, acertos: 4 });
      expect(parar.isError).toBe(false);
      expect(parar.dados).toMatchObject({ cronometro: "parado", materia: "Matemática", voltaFechada: null });
      expect(parar.dados.id).toEqual(expect.any(String));
      expect((await chamar(client, "consultar_cronometro")).dados.cronometro).toBeNull();
      expect((await chamar(client, "listar_registros", { cicloId })).dados.total).toBe(2);
    } finally {
      await client.close();
    }
  });
});

describe("MCP: Cronômetro atômico em erros de negócio", () => {
  it("erro de nota ausente em 'parar' não pausa nem encerra o Cronômetro; com a nota, grava e encerra", async () => {
    const { usuario, client } = await prepararCliente();
    try {
      const ciclo = await chamar(client, "criar_ciclo", {
        nome: "Revisão",
        materias: [{ nome: "Português", questoesDaProva: 10, dificuldade: "media" }],
      });
      const cicloId = ciclo.dados.id as string;
      const materiaId = (await chamar(client, "detalhe_ciclo", { cicloId })).dados.materias[0].id as string;
      const topicoId = (await chamar(client, "criar_topico", { materiaId, nome: "Crase" })).dados.id as string;
      // Faixas padrão: mínimo 5 questões; com 2 questões e sem acertos a nota precisa ser informada pelo Usuário.
      await iniciarCronometro(db, usuario, materiaId, new Date(Date.now() - 10 * 60_000), topicoId, null);

      const erro = await chamar(client, "registrar_estudo_do_cronometro", { modo: "parar", tipo: "Exercícios", questoes: 2 });
      expect(erro).toMatchObject({ isError: true, texto: "Escolha a nota da revisão." });
      const aposErro = await chamar(client, "consultar_cronometro");
      expect(aposErro.dados.cronometro).toMatchObject({ materiaId, topicoId, rodando: true });
      expect((await chamar(client, "listar_registros", { cicloId })).dados.total).toBe(0);

      const ok = await chamar(client, "registrar_estudo_do_cronometro", { modo: "parar", tipo: "Exercícios", questoes: 2, nota: "Bom" });
      expect(ok.isError).toBe(false);
      expect(ok.dados).toMatchObject({ cronometro: "parado", materia: "Português" });
      expect((await chamar(client, "consultar_cronometro")).dados.cronometro).toBeNull();
      expect((await chamar(client, "listar_registros", { cicloId })).dados.total).toBe(1);
    } finally {
      await client.close();
    }
  });
});

describe("MCP: isolamento entre Usuários", () => {
  it("um token só enxerga e altera os dados do próprio Usuário", async () => {
    const ana = await prepararCliente("ana@exemplo.com");
    const bia = await prepararCliente("bia@exemplo.com");
    try {
      const ciclo = await chamar(ana.client, "criar_ciclo", { nome: "Só da Ana" });
      const cicloId = ciclo.dados.id as string;
      const etapa = await chamar(ana.client, "adicionar_etapa", { cicloId, nome: "História", cargaMinutos: 60 });
      const materiaId = etapa.dados.materiaId as string;
      const topico = await chamar(ana.client, "criar_topico", { materiaId, nome: "Brasil República" });
      const topicoId = topico.dados.id as string;
      const registro = await chamar(ana.client, "registrar_estudo", {
        materiaId,
        tipo: "Teoria",
        duracaoMinutos: 30,
        questoes: 10,
        acertos: 7,
        topicoId,
      });
      const registroId = registro.dados.id as string;

      const biaChamar = (nome: string, argumentos: Record<string, unknown> = {}) => chamar(bia.client, nome, argumentos);

      expect(await biaChamar("listar_registros", { cicloId })).toMatchObject({ isError: false, dados: { registros: [], total: 0, temMais: false } });
      expect(await biaChamar("listar_materias_copiaveis", { cicloId })).toMatchObject({ isError: false, dados: [] });
      expect((await biaChamar("detalhe_ciclo", { cicloId })).texto).toBe("Ciclo não encontrado.");
      expect((await biaChamar("obter_materia", { cicloId, materiaId })).texto).toBe("Matéria não encontrado.");
      expect((await biaChamar("obter_faixas", { cicloId })).texto).toBe("Ciclo não encontrado.");
      expect((await biaChamar("listar_voltas", { cicloId })).texto).toBe("Ciclo não encontrado.");
      expect((await biaChamar("estatisticas", { cicloId })).texto).toBe("Ciclo não encontrado.");
      expect((await biaChamar("salvar_faixas", { cicloId, erreiAte: 10, dificilAte: 20, bomAte: 30, minimo: 1 })).texto).toBe("Ciclo não encontrado.");
      expect((await biaChamar("arquivar_ciclo", { cicloId })).texto).toBe("Ciclo não encontrado.");
      expect((await biaChamar("renomear_ciclo", { cicloId, nome: "Invadido" })).texto).toBe("Ciclo não encontrado.");
      expect((await biaChamar("adicionar_etapa", { cicloId, nome: "Invadida", cargaMinutos: 10 })).texto).toBe("Ciclo não encontrado.");
      expect((await biaChamar("registrar_estudo", { materiaId, tipo: "Teoria", duracaoMinutos: 30 })).texto).toBe("Matéria não encontrado.");
      expect((await biaChamar("editar_registro", { registroId, materiaId, tipo: "Teoria", duracaoMinutos: 30 })).texto).toBe("Registro não encontrado.");
      expect((await biaChamar("excluir_registro", { registroId })).texto).toBe("Registro não encontrado.");
      expect((await biaChamar("criar_topico", { materiaId, nome: "Infiltrado" })).texto).toBe("Matéria não encontrado.");
      expect((await biaChamar("marcar_topico", { topicoId, estudado: true })).texto).toBe("Tópico não encontrado.");
      expect((await biaChamar("excluir_topico", { topicoId })).texto).toBe("Tópico não encontrado.");
      expect((await biaChamar("iniciar_cronometro", { materiaId })).texto).toBe("Matéria não encontrado.");
      expect((await biaChamar("copiar_materia", { cicloId, origemId: materiaId, nome: "Cópia", cargaMinutos: 30 })).texto).toBe("Ciclo não encontrado.");
      expect((await biaChamar("obter_configuracao")).dados).toEqual({ metaPadraoMinutos: null, descansoPadraoMinutos: 5 });

      const biaHome = await biaChamar("resumo_hoje");
      expect(biaHome.dados.ciclos).toEqual([]);
      expect(biaHome.dados.indicadores.hojeMinutos).toBe(0);

      // Os dados da Ana continuam intactos e visíveis só para ela.
      const detalhe = await chamar(ana.client, "detalhe_ciclo", { cicloId });
      expect(detalhe.dados).toMatchObject({ nome: "Só da Ana", arquivado: false });
      expect(detalhe.dados.etapas).toHaveLength(1);
      expect(detalhe.dados.etapas[0].nome).toBe("História");
      const lista = await chamar(ana.client, "listar_registros", { cicloId });
      expect(lista.dados.total).toBe(1);
      expect(lista.dados.registros[0]).toMatchObject({ id: registroId, duracaoMinutos: 30, questoes: 10, acertos: 7 });
      const materia = await chamar(ana.client, "obter_materia", { cicloId, materiaId });
      expect(materia.dados.estudados).toBe(0);
      expect(materia.dados.topicos.map((t: { nome: string }) => t.nome)).toEqual(["Brasil República"]);
      const homeAna = await chamar(ana.client, "resumo_hoje");
      expect(homeAna.dados.indicadores.hojeMinutos).toBe(30);
    } finally {
      await ana.client.close();
      await bia.client.close();
    }
  });
});

describe("MCP: erros de validação e de negócio", () => {
  it("devolve isError com mensagem em português e o servidor continua atendendo", async () => {
    const { client } = await prepararCliente();
    try {
      expect(await chamar(client, "criar_ciclo", { nome: "   " })).toMatchObject({ isError: true, texto: "Informe o nome do ciclo." });
      const ciclo = await chamar(client, "criar_ciclo", { nome: "Válido" });
      const cicloId = ciclo.dados.id as string;
      const etapa = await chamar(client, "adicionar_etapa", { cicloId, nome: "Matéria", cargaMinutos: 30 });
      const materiaId = etapa.dados.materiaId as string;

      expect(await chamar(client, "registrar_estudo", { materiaId, tipo: "Teoria", duracaoMinutos: 0 })).toMatchObject({
        isError: true,
        texto: "A duração precisa ter de 1 minuto a 24 horas.",
      });
      expect(await chamar(client, "registrar_estudo", { materiaId, tipo: "Teoria", duracaoMinutos: 30, questoes: 5, acertos: 6 })).toMatchObject({
        isError: true,
        texto: "Os acertos não podem passar do total de questões.",
      });
      expect(await chamar(client, "registrar_estudo", { materiaId, tipo: "Teoria", duracaoMinutos: 30, dia: "2999-01-01" })).toMatchObject({
        isError: true,
        texto: "A data do estudo não pode estar no futuro.",
      });
      expect(await chamar(client, "registrar_estudo", { materiaId, tipo: "Teoria", duracaoMinutos: 30, dia: "31/12/2026" })).toMatchObject({
        isError: true,
        texto: "Informe uma data válida.",
      });
      expect(await chamar(client, "registrar_estudo", { materiaId, tipo: "Teoria", duracaoMinutos: 30, topicoId: null, conteudoLivre: "x", questoes: 1, acertos: 1 })).toMatchObject({
        isError: false,
      });
      expect(await chamar(client, "registrar_estudo", { materiaId, tipo: "Teoria", duracaoMinutos: 30, questoes: 3, acertos: 2, conteudoLivre: "x", topicoId: null })).toMatchObject({ isError: false });

      expect(await chamar(client, "salvar_configuracao", {})).toMatchObject({ isError: true, texto: "Informe ao menos uma configuração para salvar." });
      expect(await chamar(client, "salvar_configuracao", { metaPadraoMinutos: 40 })).toMatchObject({
        isError: true,
        texto: "O pomodoro dura 30 ou 50 minutos.",
      });
      expect(await chamar(client, "salvar_configuracao", { descansoPadraoMinutos: 12 })).toMatchObject({
        isError: true,
        texto: "O descanso dura de 5 a 10 minutos.",
      });
      // Um campo válido e outro inválido: nada é salvo pela metade.
      expect(await chamar(client, "salvar_configuracao", { metaPadraoMinutos: 30, descansoPadraoMinutos: 12 })).toMatchObject({
        isError: true,
        texto: "O descanso dura de 5 a 10 minutos.",
      });
      expect((await chamar(client, "obter_configuracao")).dados).toEqual({ metaPadraoMinutos: null, descansoPadraoMinutos: 5 });
      expect(await chamar(client, "salvar_faixas", { cicloId, erreiAte: 70, dificilAte: 60, bomAte: 90, minimo: 5 })).toMatchObject({
        isError: true,
        texto: "Cada limite deve ser maior que o anterior.",
      });
      expect(await chamar(client, "criar_topico", { materiaId, nome: "   " })).toMatchObject({
        isError: true,
        texto: "O nome do tópico precisa ter de 1 a 120 caracteres.",
      });
      expect(await chamar(client, "importar_topicos", { materiaId, texto: "\n\n" })).toMatchObject({
        isError: true,
        texto: "Nada para importar.",
      });
      expect((await chamar(client, "detalhe_ciclo", { cicloId: "nao-existe" })).texto).toBe("Ciclo não encontrado.");
      expect((await chamar(client, "remover_etapa", { etapaId: "nao-existe" })).texto).toBe("Etapa não encontrado.");
      expect((await chamar(client, "reordenar_etapas", { cicloId, ids: [] })).texto).toBe("A nova ordem precisa conter todas as etapas do ciclo.");
      expect((await chamar(client, "pausar_cronometro")).texto).toBe("Cronômetro não encontrado.");
      expect((await chamar(client, "retomar_cronometro")).texto).toBe("Cronômetro não encontrado.");
      expect((await chamar(client, "registrar_estudo_do_cronometro", { modo: "continuar", tipo: "Teoria" })).texto).toBe("Cronômetro não encontrado.");

      // Erro de esquema (validação do SDK) também volta como isError, sem derrubar o servidor.
      const semTipo = await chamar(client, "registrar_estudo", { materiaId, duracaoMinutos: 30 });
      expect(semTipo.isError).toBe(true);
      expect(semTipo.texto.length).toBeGreaterThan(0);

      // Depois de todos os erros, o servidor segue respondendo.
      const depois = await chamar(client, "detalhe_ciclo", { cicloId });
      expect(depois.isError).toBe(false);
      expect(depois.dados.nome).toBe("Válido");
    } finally {
      await client.close();
    }
  });
});
