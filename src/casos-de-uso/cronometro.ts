import { and, eq, isNotNull, isNull, sql, type SQL } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import type { Db } from "@/db";
import { ciclo, cronometro, materia, topico } from "@/db/schema";
import { LIMITES_DO_REGISTRO, METAS_DO_POMODORO, TRECHO_MINIMO_SEGUNDOS } from "@/dominio";
import { ESCRITA_EM_ARQUIVADO, NaoEncontradoError, ValidacaoError } from "./erros";
import type { Usuario } from "./usuario";

export type CronometroAtivo = {
  materiaId: string;
  materia: string;
  cicloId: string;
  ciclo: string;
  /** O Tópico da Revisão que ele estuda, ou nulo. */
  topicoId: string | null;
  /** Tempo estudado até `agora`, sem o tempo pausado. */
  segundos: number;
  rodando: boolean;
  /** A Meta do pomodoro em minutos, ou nula no modo Livre. */
  metaMinutos: number | null;
  /** Parte de `segundos` que já virou Registro com "Registrar e continuar". */
  registradoSegundos: number;
  /** Quando este Cronômetro começou: distingue um Cronômetro de outro iniciado depois. */
  iniciadoEm: Date;
};

export function validarMeta(metaMinutos: number | null): void {
  if (metaMinutos !== null && !(METAS_DO_POMODORO as readonly number[]).includes(metaMinutos))
    throw new ValidacaoError("O pomodoro dura 30 ou 50 minutos.");
}

/**
 * O trecho do Cronômetro que um Registro de estudo recebe: "continuar" mantém o Cronômetro, "parar" o
 * encerra ao salvar.
 */
export type SugestaoDeRegistro = {
  modo: "continuar" | "parar";
  /** Minutos arredondados, de 1 minuto a 24 horas. */
  duracaoMinutos: number;
  /** O tempo passou de 24 horas e a duração sugerida foi limitada. */
  passouDoLimite: boolean;
  /** O tempo já registrado quando o trecho foi lido: o Registro só grava se ainda for este. */
  desde: number;
  /** O tempo estudado quando o trecho foi lido: o fim do trecho. */
  ate: number;
  /** O início do Cronômetro lido, em milissegundos: o Registro só grava se ainda for o mesmo Cronômetro. */
  inicio: number;
};

export type CronometroParado = SugestaoDeRegistro & { materiaId: string; topicoId: string | null };

/** Recusa de um Registro cujo trecho outro Registro já levou (dois cliques, outro aparelho). */
export const TEMPO_JA_REGISTRADO = "Este tempo já foi registrado. Atualizamos o cronômetro.";


/**
 * Minutos que o trecho de `desde` a `ate` vale. A marca do registrado avança por eles × 60, não até
 * `ate`: o arredondamento de um trecho passa para o próximo e a soma fica fiel ao tempo estudado.
 */
export function minutosDoTrecho(desde: number, ate: number): { minutos: number; passouDoLimite: boolean } {
  const minutos = Math.max(1, Math.round((ate - desde) / 60));
  const { duracaoMaximaMinutos } = LIMITES_DO_REGISTRO;
  return { minutos: Math.min(minutos, duracaoMaximaMinutos), passouDoLimite: minutos > duracaoMaximaMinutos };
}

function sugestao(ativo: CronometroAtivo, modo: SugestaoDeRegistro["modo"]): CronometroParado {
  const { minutos, passouDoLimite } = minutosDoTrecho(ativo.registradoSegundos, ativo.segundos);
  return { modo, materiaId: ativo.materiaId, topicoId: ativo.topicoId, duracaoMinutos: minutos, passouDoLimite, desde: ativo.registradoSegundos, ate: ativo.segundos, inicio: ativo.iniciadoEm.getTime() };
}

const POSTGRES_VIOLACAO_DE_UNICIDADE = "23505";

/** Regra única do tempo estudado: o acumulado mais o trecho que está correndo (nenhum, se pausado). */
export const segundosAte = (agora: Date) =>
  sql<number>`${cronometro.acumuladoSegundos} + coalesce(greatest(0, round(extract(epoch from (${agora.toISOString()}::timestamptz - ${cronometro.rodandoDesde})))), 0)::int`;

export async function obterCronometro(db: Db, usuario: Usuario, agora = new Date()): Promise<CronometroAtivo | null> {
  const [linha] = await db
    .select({
      materiaId: materia.id,
      materia: materia.nome,
      cicloId: ciclo.id,
      ciclo: ciclo.nome,
      topicoId: cronometro.topicoId,
      segundos: segundosAte(agora),
      rodando: sql<boolean>`${cronometro.rodandoDesde} is not null`,
      metaMinutos: cronometro.metaMinutos,
      registradoSegundos: cronometro.registradoSegundos,
      iniciadoEm: cronometro.iniciadoEm,
    })
    .from(cronometro)
    .innerJoin(materia, eq(materia.id, cronometro.materiaId))
    .innerJoin(ciclo, eq(ciclo.id, materia.cicloId))
    .where(eq(cronometro.usuarioId, usuario.id));
  return linha ?? null;
}

/**
 * Inicia o Cronômetro na Matéria; com `topicoId` (um Tópico dela), o registro ao parar já sai com ele.
 * Com `metaMinutos` (30 ou 50), é um Pomodoro: a Meta fica fixa até o Cronômetro sumir.
 */
export async function iniciarCronometro(db: Db, usuario: Usuario, materiaId: string, agora = new Date(), topicoId: string | null = null, metaMinutos: number | null = null): Promise<void> {
  validarMeta(metaMinutos);
  try {
    // O Ciclo fica travado até o insert: arquivar (que trava o mesmo Ciclo) não deixa um Cronômetro passar a vez.
    await db.transaction(async (tx) => {
      const [alvo] = await tx
        .select({ id: materia.id, arquivadoEm: ciclo.arquivadoEm })
        .from(materia)
        .innerJoin(ciclo, eq(ciclo.id, materia.cicloId))
        .where(and(eq(materia.id, materiaId), eq(ciclo.usuarioId, usuario.id)))
        .for("update", { of: ciclo });
      if (!alvo) throw new NaoEncontradoError("Matéria");
      if (alvo.arquivadoEm) throw new ValidacaoError(ESCRITA_EM_ARQUIVADO);
      if (topicoId) {
        const [doTopico] = await tx.select({ id: topico.id }).from(topico).where(and(eq(topico.id, topicoId), eq(topico.materiaId, materiaId)));
        if (!doTopico) throw new NaoEncontradoError("Tópico");
      }
      // A chave primária é o Usuário: o banco garante um único Cronômetro, mesmo com cliques simultâneos.
      await tx.insert(cronometro).values({ usuarioId: usuario.id, materiaId, topicoId, rodandoDesde: agora, metaMinutos, iniciadoEm: agora });
    });
  } catch (erro) {
    if ((erro as { cause?: { code?: string } }).cause?.code === POSTGRES_VIOLACAO_DE_UNICIDADE)
      throw new ValidacaoError("Já existe um cronômetro rodando. Pare ou descarte antes de iniciar outro.");
    throw erro;
  }
}

/**
 * Aplica a transição só se o Cronômetro estiver no estado de partida (`condicao`), num UPDATE atômico.
 * Se não aplicou, ou ele já está no estado final (idempotente) ou não existe.
 */
async function transitar(db: Db, usuario: Usuario, condicao: SQL, mudanca: PgUpdateSetSource<typeof cronometro>) {
  const [alterado] = await db
    .update(cronometro)
    .set(mudanca)
    .where(and(eq(cronometro.usuarioId, usuario.id), condicao))
    .returning({ usuarioId: cronometro.usuarioId });
  if (alterado) return;
  const [existe] = await db.select({ id: cronometro.usuarioId }).from(cronometro).where(eq(cronometro.usuarioId, usuario.id));
  if (!existe) throw new NaoEncontradoError("Cronômetro");
}

export const pausarCronometro = (db: Db, usuario: Usuario, agora = new Date()) =>
  transitar(db, usuario, isNotNull(cronometro.rodandoDesde), { acumuladoSegundos: segundosAte(agora), rodandoDesde: null });

export const retomarCronometro = (db: Db, usuario: Usuario, agora = new Date()) =>
  transitar(db, usuario, isNull(cronometro.rodandoDesde), { rodandoDesde: agora });

export async function descartarCronometro(db: Db, usuario: Usuario): Promise<void> {
  const [removido] = await db.delete(cronometro).where(eq(cronometro.usuarioId, usuario.id)).returning({ usuarioId: cronometro.usuarioId });
  if (!removido) throw new NaoEncontradoError("Cronômetro");
}

/**
 * Lê o trecho ainda não registrado sem pausar o Cronômetro, para "Registrar e continuar". O
 * registrado só avança quando o Registro é salvo; cancelar o formulário não muda nada.
 */
export async function trechoDoCronometro(db: Db, usuario: Usuario, agora = new Date()): Promise<CronometroParado> {
  const ativo = await obterCronometro(db, usuario, agora);
  if (!ativo) throw new NaoEncontradoError("Cronômetro");
  if (ativo.segundos - ativo.registradoSegundos < TRECHO_MINIMO_SEGUNDOS) throw new ValidacaoError("Ainda não há 1 minuto para registrar.");
  return sugestao(ativo, "continuar");
}

/**
 * Pausa o Cronômetro e devolve o trecho ainda não registrado para preencher o Registro de estudo. O
 * Cronômetro só some quando o registro é salvo (`registrarEstudo` com o trecho); cancelar o
 * formulário o deixa pausado. Sem 1 minuto a registrar depois de Registros parciais, o Cronômetro
 * some já aqui e devolve nulo: não há o que registrar.
 */
export async function pararCronometro(db: Db, usuario: Usuario, agora = new Date()): Promise<CronometroParado | null> {
  await pausarCronometro(db, usuario, agora);
  const ativo = await obterCronometro(db, usuario, agora);
  if (!ativo) throw new NaoEncontradoError("Cronômetro");
  if (ativo.registradoSegundos > 0 && ativo.segundos - ativo.registradoSegundos < TRECHO_MINIMO_SEGUNDOS) {
    await db.delete(cronometro).where(eq(cronometro.usuarioId, usuario.id));
    return null;
  }
  return sugestao(ativo, "parar");
}
