import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { NaoEncontradoError, ValidacaoError } from "@/casos-de-uso/erros";
import { tokenMcp } from "@/db/schema";
import {
  autenticarTokenMcp,
  criarTokenMcp,
  gerarTokenMcp,
  hashDoTokenMcp,
  listarTokensMcp,
  PREFIXO_DO_TOKEN_MCP,
  revogarTokenMcp,
  tokenDoCabecalho,
} from "@/mcp/tokens";
import { bancoDeTeste, cadastrar, limparBanco } from "./apoio";

const db = bancoDeTeste();
beforeEach(() => limparBanco(db));
afterAll(() => db.$client.end());

describe("tokens de MCP", () => {
  it("gera token aleatório com prefixo e hash SHA-256, sem guardar o texto puro", async () => {
    const a = gerarTokenMcp();
    const b = gerarTokenMcp();
    expect(a.token).not.toBe(b.token);
    expect(a.token.startsWith(PREFIXO_DO_TOKEN_MCP)).toBe(true);
    expect(a.hash).toHaveLength(64);
    expect(a.hash).toBe(hashDoTokenMcp(a.token));
    expect(a.token).not.toContain(a.hash);
    expect(a.prefixo).toBe(a.token.slice(0, a.prefixo.length));
    expect(a.hash).not.toBe(b.hash);

    const ana = await cadastrar(db, "ana@exemplo.com");
    const criado = await criarTokenMcp(db, ana, { nome: "Notebook" });
    const [linha] = await db.select().from(tokenMcp).where(eq(tokenMcp.id, criado.id));
    expect(linha.hash).toBe(hashDoTokenMcp(criado.token));
    expect(linha.hash).not.toBe(criado.token);
    expect(JSON.stringify(linha)).not.toContain(criado.token);
    expect(linha).toMatchObject({ usuarioId: ana.id, nome: "Notebook", prefixo: criado.prefixo, revogadoEm: null });

    const lista = await listarTokensMcp(db, ana);
    expect(lista).toHaveLength(1);
    expect(JSON.stringify(lista)).not.toContain(criado.token);
    expect(lista[0]).not.toHaveProperty("token");
    expect(lista[0]).not.toHaveProperty("hash");
  });

  it("lê o Bearer do cabeçalho e recusa outros formatos", () => {
    expect(tokenDoCabecalho("Bearer el_mcp_abc")).toBe("el_mcp_abc");
    expect(tokenDoCabecalho("  bearer   el_mcp_abc ")).toBe("el_mcp_abc");
    expect(tokenDoCabecalho(null)).toBeNull();
    expect(tokenDoCabecalho("")).toBeNull();
    expect(tokenDoCabecalho("Basic dXNlcjpzZW5oYQ==")).toBeNull();
    expect(tokenDoCabecalho("Bearer")).toBeNull();
    expect(tokenDoCabecalho("Bearer um dois")).toBeNull();
  });

  it("autentica só token existente, não revogado, e atualiza o último uso", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const criado = await criarTokenMcp(db, ana, { nome: "Notebook", agora: new Date("2026-01-01T10:00:00Z") });
    const uso = new Date("2026-01-02T12:00:00Z");

    expect(await autenticarTokenMcp(db, criado.token, uso)).toEqual({ usuarioId: ana.id });
    expect(await autenticarTokenMcp(db, `${criado.token}x`, uso)).toBeNull();
    expect(await autenticarTokenMcp(db, "el_mcp_invalido", uso)).toBeNull();

    const [linha] = await db.select().from(tokenMcp).where(eq(tokenMcp.id, criado.id));
    expect(linha.ultimoUsoEm?.toISOString()).toBe(uso.toISOString());
    const [listado] = await listarTokensMcp(db, ana);
    expect(listado.ultimoUsoEm?.toISOString()).toBe(uso.toISOString());
  });

  it("revoga token do próprio Usuário, inclusive de novo sem erro, e não deixa revogado autenticar", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const bia = await cadastrar(db, "bia@exemplo.com");
    const criado = await criarTokenMcp(db, ana, { nome: "Notebook" });
    const revogadoEm = new Date("2026-01-03T09:00:00Z");

    await expect(revogarTokenMcp(db, bia, criado.id)).rejects.toBeInstanceOf(NaoEncontradoError);
    expect(await autenticarTokenMcp(db, criado.token)).toEqual({ usuarioId: ana.id });

    await revogarTokenMcp(db, ana, criado.id, revogadoEm);
    expect(await autenticarTokenMcp(db, criado.token)).toBeNull();
    const [linha] = await db.select().from(tokenMcp).where(eq(tokenMcp.id, criado.id));
    expect(linha.revogadoEm?.toISOString()).toBe(revogadoEm.toISOString());

    await revogarTokenMcp(db, ana, criado.id, new Date("2026-01-04T09:00:00Z"));
    const [depois] = await db.select().from(tokenMcp).where(eq(tokenMcp.id, criado.id));
    expect(depois.revogadoEm?.toISOString()).toBe(revogadoEm.toISOString());

    const outro = await criarTokenMcp(db, ana, { nome: "Celular" });
    expect(await autenticarTokenMcp(db, outro.token)).toEqual({ usuarioId: ana.id });
    const lista = await listarTokensMcp(db, ana);
    expect(lista).toHaveLength(2);
    expect(lista.find((t) => t.id === criado.id)?.revogadoEm?.toISOString()).toBe(revogadoEm.toISOString());
    expect(await listarTokensMcp(db, bia)).toEqual([]);
  });

  it("valida o nome do token", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    await expect(criarTokenMcp(db, ana, { nome: "   " })).rejects.toBeInstanceOf(ValidacaoError);
    await expect(criarTokenMcp(db, ana, { nome: "x".repeat(61) })).rejects.toThrow("no máximo 60 caracteres");
    await expect(criarTokenMcp(db, ana, { nome: "x".repeat(60) })).resolves.toHaveProperty("token");
  });
});
