import { createMcpHandler, type AuthInfo } from "@modelcontextprotocol/server";
import type { Db } from "@/db";
import { criarServidorMcp } from "@/mcp/servidor";
import { autenticarTokenMcp, tokenDoCabecalho } from "@/mcp/tokens";

const SEM_CACHE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

const handlersPorBanco = new WeakMap<Db, ReturnType<typeof criarHandler>>();

function criarHandler(db: Db) {
  return createMcpHandler(
    ({ authInfo }) => {
      const usuarioId = authInfo?.clientId;
      if (!usuarioId) throw new Error("Requisição MCP sem usuário autenticado.");
      return criarServidorMcp({ db, usuarioId });
    },
    {
      // Clientes modernos recebem JSON único (sem SSE); o fallback legado sem sessão do SDK pode responder em SSE.
      responseMode: "json",
      // Aceita também clientes da revisão 2025 do protocolo, sem sessão (cada requisição é independente).
      legacy: "stateless",
      onerror: (erro) => console.error("[mcp] erro no handler:", erro),
    },
  );
}

function handlerDoBanco(db: Db) {
  let handler = handlersPorBanco.get(db);
  if (!handler) {
    handler = criarHandler(db);
    handlersPorBanco.set(db, handler);
  }
  return handler;
}

/**
 * Porta HTTP do MCP: valida `Authorization: Bearer <token>` antes de qualquer coisa e responde 401
 * em JSON, sem cookie e sem redirecionar. O token identifica um único Usuário; o servidor MCP é
 * construído por requisição para aquele Usuário (nenhuma ferramenta aceita id de Usuário).
 */
export async function responderMcp(db: Db, request: Request): Promise<Response> {
  const token = tokenDoCabecalho(request.headers.get("authorization"));
  const autenticado = token ? await autenticarTokenMcp(db, token) : null;
  if (!token || !autenticado) {
    return Response.json(
      { erro: "Token de acesso inválido ou ausente." },
      { status: 401, headers: { ...SEM_CACHE, "WWW-Authenticate": 'Bearer realm="estudo-livre"' } },
    );
  }
  const authInfo: AuthInfo = { token, clientId: autenticado.usuarioId, scopes: ["mcp"] };
  const resposta = await handlerDoBanco(db).fetch(request, { authInfo });
  resposta.headers.set("Cache-Control", "no-store");
  resposta.headers.set("X-Content-Type-Options", "nosniff");
  return resposta;
}
