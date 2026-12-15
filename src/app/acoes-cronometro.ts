"use server";

import { revalidatePath } from "next/cache";
import {
  descartarCronometro,
  iniciarCronometro,
  NaoEncontradoError,
  pararCronometro,
  pausarCronometro,
  retomarCronometro,
  trechoDoCronometro,
  type CronometroParado,
  type Usuario,
  ValidacaoError,
} from "@/casos-de-uso";
import { obterDb } from "@/db";
import { exigirUsuario } from "@/sessao";

export type ResultadoDoCronometro =
  | { erro: string; parado?: undefined; aviso?: undefined }
  | { erro?: undefined; aviso?: string; /** Em `parar` e `continuar`: o trecho para preencher o registro. */ parado?: CronometroParado };

/** Executa a operação e traduz os erros esperados em mensagem; a tela se atualiza com o estado do servidor. */
async function executar(operacao: (usuario: Usuario) => Promise<ResultadoDoCronometro | void>): Promise<ResultadoDoCronometro> {
  const usuario = await exigirUsuario();
  try {
    return (await operacao(usuario)) ?? {};
  } catch (erro) {
    if (erro instanceof ValidacaoError) return { erro: erro.message };
    if (erro instanceof NaoEncontradoError) return { erro: "Este cronômetro não existe mais. Atualizamos a tela." };
    throw erro;
  } finally {
    // Também depois de um erro: a tela mostra o estado atual do servidor.
    revalidatePath("/", "layout");
  }
}

/** `metaMinutos`: a Meta do pomodoro (30 ou 50), ou nula no modo Livre. */
export async function iniciar(materiaId: string, topicoId: string | undefined, metaMinutos: number | null) {
  return executar((u) => iniciarCronometro(obterDb(), u, materiaId, new Date(), topicoId ?? null, metaMinutos));
}

export async function pausar() {
  return executar((u) => pausarCronometro(obterDb(), u));
}

export async function retomar() {
  return executar((u) => retomarCronometro(obterDb(), u));
}

export async function descartar() {
  return executar(async (u) => {
    await descartarCronometro(obterDb(), u);
    return { aviso: "Cronômetro descartado. Nada foi registrado." };
  });
}

/** Sem tempo a registrar depois de Registros parciais, o Cronômetro some sem abrir o registro. */
export async function parar() {
  return executar(async (u) => {
    const parado = await pararCronometro(obterDb(), u);
    return parado ? { parado } : { aviso: "Cronômetro parado. Todo o tempo já estava registrado." };
  });
}

/** "Registrar e continuar": o trecho ainda não registrado, sem pausar o Cronômetro. */
export async function continuar() {
  return executar(async (u) => ({ parado: await trechoDoCronometro(obterDb(), u) }));
}
