"use server";

import { revalidatePath } from "next/cache";
import { salvarMetaPadrao, ValidacaoError } from "@/casos-de-uso";
import { obterDb } from "@/db";
import { exigirUsuario } from "@/sessao";

/** Salva o modo do botão Iniciar: a Meta do pomodoro (30 ou 50), ou nula no modo Livre. */
export async function salvarModoPadrao(metaMinutos: number | null): Promise<{ erro?: string }> {
  const usuario = await exigirUsuario();
  try {
    await salvarMetaPadrao(obterDb(), usuario, metaMinutos);
    return {};
  } catch (erro) {
    if (erro instanceof ValidacaoError) return { erro: erro.message };
    throw erro;
  } finally {
    revalidatePath("/", "layout");
  }
}
