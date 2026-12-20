"use server";

import { revalidatePath } from "next/cache";
import { NaoEncontradoError, ValidacaoError } from "@/casos-de-uso/erros";
import { obterDb } from "@/db";
import { criarTokenMcp, revogarTokenMcp } from "@/mcp/tokens";
import { exigirUsuario } from "@/sessao";

export type EstadoCriacaoTokenMcp = { erro?: string; token?: string };

/** Cria um token do Usuário da sessão; o texto puro vai só nesta resposta e não é guardado em lugar nenhum. */
export async function criarTokenMcpDaConta(_: EstadoCriacaoTokenMcp, dados: FormData): Promise<EstadoCriacaoTokenMcp> {
  const usuario = await exigirUsuario();
  try {
    const criado = await criarTokenMcp(obterDb(), usuario, { nome: String(dados.get("nome") ?? "") });
    revalidatePath("/configuracoes");
    return { token: criado.token };
  } catch (erro) {
    if (erro instanceof ValidacaoError) return { erro: erro.message };
    throw erro;
  }
}

/** Revoga um token do próprio Usuário da sessão; token de outro Usuário não é encontrado. */
export async function revogarTokenMcpDaConta(id: string): Promise<{ erro?: string }> {
  const usuario = await exigirUsuario();
  try {
    await revogarTokenMcp(obterDb(), usuario, id);
    revalidatePath("/configuracoes");
    return {};
  } catch (erro) {
    if (erro instanceof NaoEncontradoError) return { erro: "Token não encontrado. Atualize a página." };
    throw erro;
  }
}
