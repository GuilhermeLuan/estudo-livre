import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, isNull } from "drizzle-orm";
import { NaoEncontradoError, ValidacaoError } from "@/casos-de-uso/erros";
import type { Db } from "@/db";
import { tokenMcp } from "@/db/schema";
import type { Usuario } from "@/casos-de-uso/usuario";

/** Marca reconhecível do token; o hash SHA-256 é o que fica no banco. */
export const PREFIXO_DO_TOKEN_MCP = "el_mcp_";
const NOME_MAXIMO = 60;
/** Quantos caracteres depois do prefixo aparecem na lista para o Usuário identificar o token. */
const CARACTERES_VISIVEIS = 5;

export type TokenMcpResumo = {
  id: string;
  nome: string;
  prefixo: string;
  criadoEm: Date;
  ultimoUsoEm: Date | null;
  revogadoEm: Date | null;
};

export type TokenMcpCriado = TokenMcpResumo & { token: string };

export const hashDoTokenMcp = (token: string) => createHash("sha256").update(token, "utf8").digest("hex");

/** Gera 256 bits aleatórios; o texto puro só existe aqui e na resposta da criação. */
export function gerarTokenMcp(): { token: string; prefixo: string; hash: string } {
  const token = `${PREFIXO_DO_TOKEN_MCP}${randomBytes(32).toString("base64url")}`;
  return { token, prefixo: token.slice(0, PREFIXO_DO_TOKEN_MCP.length + CARACTERES_VISIVEIS), hash: hashDoTokenMcp(token) };
}

/** Extrai o token de `Authorization: Bearer <token>`; qualquer outro formato é recusado. */
export function tokenDoCabecalho(authorization: string | null): string | null {
  if (!authorization) return null;
  const partes = authorization.trim().split(/\s+/);
  if (partes.length !== 2 || partes[0].toLowerCase() !== "bearer") return null;
  return partes[1] || null;
}

const colunasDoResumo = {
  id: tokenMcp.id,
  nome: tokenMcp.nome,
  prefixo: tokenMcp.prefixo,
  criadoEm: tokenMcp.criadoEm,
  ultimoUsoEm: tokenMcp.ultimoUsoEm,
  revogadoEm: tokenMcp.revogadoEm,
};

/** Cria um token do Usuário e devolve o texto puro uma única vez. */
export async function criarTokenMcp(db: Db, usuario: Usuario, dados: { nome: string; agora?: Date }): Promise<TokenMcpCriado> {
  const nome = dados.nome.trim();
  if (!nome) throw new ValidacaoError("Informe um nome para o token.");
  if ([...nome].length > NOME_MAXIMO) throw new ValidacaoError(`O nome do token pode ter no máximo ${NOME_MAXIMO} caracteres.`);
  const { token, prefixo, hash } = gerarTokenMcp();
  const [linha] = await db
    .insert(tokenMcp)
    .values({ usuarioId: usuario.id, nome, prefixo, hash, criadoEm: dados.agora })
    .returning(colunasDoResumo);
  return { ...linha, token };
}

/** Tokens do Usuário, do mais recente ao mais antigo, inclusive os revogados (sem o texto puro). */
export async function listarTokensMcp(db: Db, usuario: Usuario): Promise<TokenMcpResumo[]> {
  return db.select(colunasDoResumo).from(tokenMcp).where(eq(tokenMcp.usuarioId, usuario.id)).orderBy(desc(tokenMcp.criadoEm), desc(tokenMcp.id));
}

/** Revoga um token do próprio Usuário; revogar de novo não muda nada. Token de outro Usuário não é encontrado. */
export async function revogarTokenMcp(db: Db, usuario: Usuario, tokenId: string, agora = new Date()): Promise<void> {
  const [linha] = await db
    .select({ id: tokenMcp.id, revogadoEm: tokenMcp.revogadoEm })
    .from(tokenMcp)
    .where(and(eq(tokenMcp.id, tokenId), eq(tokenMcp.usuarioId, usuario.id)));
  if (!linha) throw new NaoEncontradoError("Token");
  if (linha.revogadoEm) return;
  await db
    .update(tokenMcp)
    .set({ revogadoEm: agora })
    .where(and(eq(tokenMcp.id, tokenId), eq(tokenMcp.usuarioId, usuario.id), isNull(tokenMcp.revogadoEm)));
}

/**
 * Confere o token pelo hash e devolve o Usuário dono, ou nulo se não existe ou foi revogado.
 * A comparação é a igualdade do índice único no banco; o texto puro nunca é armazenado nem consultado.
 */
export async function autenticarTokenMcp(db: Db, token: string, agora = new Date()): Promise<{ usuarioId: string } | null> {
  if (!token.startsWith(PREFIXO_DO_TOKEN_MCP) || token.length < PREFIXO_DO_TOKEN_MCP.length + 32) return null;
  const [linha] = await db
    .update(tokenMcp)
    .set({ ultimoUsoEm: agora })
    .where(and(eq(tokenMcp.hash, hashDoTokenMcp(token)), isNull(tokenMcp.revogadoEm)))
    .returning({ usuarioId: tokenMcp.usuarioId });
  return linha ?? null;
}
