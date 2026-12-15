"use server";

import { revalidatePath } from "next/cache";
import { NaoEncontradoError, registrarEstudo, TEMPO_JA_REGISTRADO, ValidacaoError } from "@/casos-de-uso";
import { obterDb } from "@/db";
import { lerFormularioDeRegistro, lerTrechoDoCronometro } from "./campos-do-registro";
import { exigirUsuario } from "@/sessao";

export type EstadoRegistro = { erro?: string; aviso?: string; enviado?: number };

export async function registrar(estado: EstadoRegistro, dados: FormData): Promise<EstadoRegistro> {
  const usuario = await exigirUsuario();
  const lido = lerFormularioDeRegistro(dados);
  if ("erro" in lido) return { erro: lido.erro, enviado: estado.enviado };
  try {
    const cronometro = lerTrechoDoCronometro(dados);
    const { materia, ciclo, voltaFechada } = await registrarEstudo(obterDb(), usuario, lido.materiaId, lido.estudo, { cronometro });
    revalidatePath("/", "layout");
    return {
      aviso: voltaFechada
        ? `Volta ${voltaFechada} fechada. Volta ${voltaFechada + 1} começou em ${ciclo}.${cronometro?.modo === "continuar" ? " O cronômetro continua." : ""}`
        : cronometro?.modo === "continuar"
          ? `Estudo registrado em ${materia}. O cronômetro continua.`
          : `Estudo registrado em ${materia}.`,
      enviado: (estado.enviado ?? 0) + 1,
    };
  } catch (erro) {
    if (erro instanceof ValidacaoError) {
      // O trecho mudou em outro lugar: a tela relê o Cronômetro.
      if (erro.message === TEMPO_JA_REGISTRADO) revalidatePath("/", "layout");
      return { erro: erro.message, enviado: estado.enviado };
    }
    if (erro instanceof NaoEncontradoError) return { erro: "Não encontramos esta matéria. Atualize a página.", enviado: estado.enviado };
    throw erro;
  }
}
