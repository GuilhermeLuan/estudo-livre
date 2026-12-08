import { eq } from "drizzle-orm";
import type { Db } from "@/db";
import { configuracao } from "@/db/schema";
import { validarMeta } from "./cronometro";
import type { Usuario } from "./usuario";

export type Configuracao = {
  /** O modo do botão Iniciar: a Meta do pomodoro em minutos, ou nula no modo Livre. */
  metaPadraoMinutos: number | null;
};

/** As Configurações do Usuário; quem nunca salvou nada fica no modo Livre. */
export async function obterConfiguracao(db: Db, usuario: Usuario): Promise<Configuracao> {
  const [linha] = await db.select({ metaPadraoMinutos: configuracao.metaPadraoMinutos }).from(configuracao).where(eq(configuracao.usuarioId, usuario.id));
  return linha ?? { metaPadraoMinutos: null };
}

export async function salvarMetaPadrao(db: Db, usuario: Usuario, metaPadraoMinutos: number | null): Promise<void> {
  validarMeta(metaPadraoMinutos);
  await db
    .insert(configuracao)
    .values({ usuarioId: usuario.id, metaPadraoMinutos })
    .onConflictDoUpdate({ target: configuracao.usuarioId, set: { metaPadraoMinutos } });
}
