import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { configuracao } from "@/db/schema";
import { DESCANSO_PADRAO, DESCANSOS } from "@/dominio";
import { validarMeta } from "./cronometro";
import { ValidacaoError } from "./erros";
import type { Usuario } from "./usuario";

export type Configuracao = {
  /** O modo do botão Iniciar: a Meta do pomodoro em minutos, ou nula no modo Livre. */
  metaPadraoMinutos: number | null;
  /** O Descanso sugerido ao fim do Pomodoro, em minutos. */
  descansoPadraoMinutos: number;
};

/** As Configurações do Usuário; quem nunca salvou nada fica no modo Livre, com Descanso de 5 min. */
export async function obterConfiguracao(db: Db, usuario: Usuario): Promise<Configuracao> {
  const [linha] = await db
    .select({ metaPadraoMinutos: configuracao.metaPadraoMinutos, descansoPadraoMinutos: configuracao.descansoPadraoMinutos })
    .from(configuracao)
    .where(eq(configuracao.usuarioId, usuario.id));
  return linha ?? { metaPadraoMinutos: null, descansoPadraoMinutos: DESCANSO_PADRAO };
}

export async function salvarMetaPadrao(db: Db, usuario: Usuario, metaPadraoMinutos: number | null): Promise<void> {
  validarMeta(metaPadraoMinutos);
  await db
    .insert(configuracao)
    .values({ usuarioId: usuario.id, metaPadraoMinutos })
    .onConflictDoUpdate({ target: configuracao.usuarioId, set: { metaPadraoMinutos } });
}

export function validarDescanso(descansoPadraoMinutos: number): void {
  if (!(DESCANSOS as readonly number[]).includes(descansoPadraoMinutos)) throw new ValidacaoError("O descanso dura de 5 a 10 minutos.");
}

export async function salvarDescansoPadrao(db: Db, usuario: Usuario, descansoPadraoMinutos: number): Promise<void> {
  validarDescanso(descansoPadraoMinutos);
  await db
    .insert(configuracao)
    .values({ usuarioId: usuario.id, descansoPadraoMinutos })
    .onConflictDoUpdate({ target: configuracao.usuarioId, set: { descansoPadraoMinutos } });
}
