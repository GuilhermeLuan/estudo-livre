import { and, eq } from "drizzle-orm";
import type { Db } from "@/db";
import { ciclo, cronometro, materia, registroDeEstudo, topico } from "@/db/schema";
import { segundosAte, minutosDoTrecho, TEMPO_JA_REGISTRADO } from "./cronometro";
import { hojeEmBrasilia } from "@/dia";
import { LIMITES_DO_REGISTRO, TIPOS_DE_ESTUDO, type TipoDeEstudo } from "@/dominio";
import type { Nota } from "@/revisao";
import { ESCRITA_EM_ARQUIVADO, NaoEncontradoError, ValidacaoError } from "./erros";
import { avaliarFechamentoDaVolta } from "./progresso";
import { faixasDoCiclo, recalcularTopico, resolverNota } from "./revisao";
import type { Usuario } from "./usuario";

export type DadosDoEstudo = {
  tipo: TipoDeEstudo;
  duracaoMinutos: number;
  /** Dia do estudo (AAAA-MM-DD, em Brasília); padrão: hoje. Não pode estar no futuro. */
  dia?: string;
  questoes?: number | null;
  acertos?: number | null;
  anotacao?: string | null;
  conteudoLivre?: string | null;
  /** Um Tópico da Matéria; exclui o Conteúdo livre. */
  topicoId?: string | null;
  /** Nota da revisão: obrigatória com Tópico e questões abaixo do Mínimo do Ciclo; vale no lugar da sugerida. */
  nota?: Nota | null;
};

const { duracaoMaximaMinutos, questoesMaximas, anotacaoMaxima, conteudoLivreMaximo } = LIMITES_DO_REGISTRO;

const DIA_ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Converte o dia digitado no formulário (AAAA-MM-DD) no instante do estudo: hoje (em Brasília)
 * vale o momento atual; um dia passado vale meio-dia de Brasília, longe das viradas de dia.
 */
export function instanteDoDia(dia: string, agora = new Date()): Date {
  const partes = DIA_ISO.exec(dia);
  const meioDia = partes && new Date(`${dia}T12:00:00-03:00`);
  if (!partes || !meioDia || Number.isNaN(meioDia.getTime()) || meioDia.toISOString().slice(0, 10) !== dia)
    throw new ValidacaoError("Informe uma data válida.");
  const hoje = hojeEmBrasilia(agora);
  if (dia > hoje) throw new ValidacaoError("A data do estudo não pode estar no futuro.");
  return dia === hoje ? agora : meioDia;
}

function inteiroEntre(valor: number, minimo: number, maximo: number) {
  return Number.isInteger(valor) && valor >= minimo && valor <= maximo;
}

function textoOpcional(texto: string | null | undefined, maximo: number, rotulo: string) {
  const limpo = texto?.trim() || null;
  if (limpo && limpo.length > maximo) throw new ValidacaoError(`${rotulo} pode ter no máximo ${maximo} caracteres.`);
  return limpo;
}

export function validar(dados: DadosDoEstudo) {
  if (!TIPOS_DE_ESTUDO.includes(dados.tipo)) throw new ValidacaoError("Escolha um tipo de estudo.");
  if (!inteiroEntre(dados.duracaoMinutos, 1, duracaoMaximaMinutos))
    throw new ValidacaoError("A duração precisa ter de 1 minuto a 24 horas.");
  if (dados.dia !== undefined) instanteDoDia(dados.dia);

  const questoes = dados.questoes ?? null;
  const acertos = dados.acertos ?? null;
  if (questoes !== null && !inteiroEntre(questoes, 0, questoesMaximas))
    throw new ValidacaoError(`Questões precisa ser um número de 0 a ${questoesMaximas}.`);
  if (acertos !== null) {
    if (questoes === null) throw new ValidacaoError("Informe as questões para registrar os acertos.");
    if (!inteiroEntre(acertos, 0, questoes)) throw new ValidacaoError("Os acertos não podem passar do total de questões.");
  }
  const conteudoLivre = textoOpcional(dados.conteudoLivre, conteudoLivreMaximo, "O conteúdo");
  if (dados.topicoId && conteudoLivre) throw new ValidacaoError("Escolha um tópico ou digite um conteúdo, não os dois.");
  return {
    tipo: dados.tipo,
    duracaoMinutos: dados.duracaoMinutos,
    questoes,
    acertos,
    anotacao: textoOpcional(dados.anotacao, anotacaoMaxima, "A anotação"),
    conteudoLivre,
    topicoId: dados.topicoId || null,
  };
}

export type OpcoesDoRegistro = {
  /**
   * O registro leva o trecho de `desde` a `ate` do Cronômetro do Usuário (em qualquer Matéria):
   * "continuar" avança o tempo registrado e mantém o Cronômetro; "parar" o encerra.
   */
  cronometro?: { modo: "continuar" | "parar"; desde: number; ate: number; inicio: number };
  /** O instante que vale como "agora" para conferir o trecho; padrão: o momento atual. */
  agora?: Date;
};

export async function registrarEstudo(db: Db, usuario: Usuario, materiaId: string, dados: DadosDoEstudo, opcoes: OpcoesDoRegistro = {}): Promise<{ id: string; materia: string; ciclo: string; voltaFechada: number | null }> {
  const registro = validar(dados);
  return db.transaction(async (tx) => {
    const [alvo] = await tx
      .select({ cicloId: materia.cicloId, nome: materia.nome, cicloNome: ciclo.nome })
      .from(materia)
      .innerJoin(ciclo, eq(ciclo.id, materia.cicloId))
      .where(and(eq(materia.id, materiaId), eq(ciclo.usuarioId, usuario.id)));
    if (!alvo) throw new NaoEncontradoError("Matéria");
    // Trava o Ciclo para que registros simultâneos não fechem a mesma Volta duas vezes.
    const [travado] = await tx.select({ arquivadoEm: ciclo.arquivadoEm }).from(ciclo).where(eq(ciclo.id, alvo.cicloId)).for("update");
    if (travado.arquivadoEm) throw new ValidacaoError(ESCRITA_EM_ARQUIVADO);
    // O instante de "hoje" vale só depois da trava: assim o registro nunca cai numa Volta que outro acabou de fechar.
    const dataHora = dados.dia === undefined ? new Date() : instanteDoDia(dados.dia);
    if (registro.topicoId) {
      // A mesma trava de excluir o Tópico: o Tópico não some entre a checagem e a gravação do Registro.
      await tx.select({ id: materia.id }).from(materia).where(eq(materia.id, materiaId)).for("update");
      const [doTopico] = await tx.select({ id: topico.id }).from(topico).where(and(eq(topico.id, registro.topicoId), eq(topico.materiaId, materiaId)));
      if (!doTopico) throw new ValidacaoError("Escolha um tópico desta matéria.");
    }
    const nota = resolverNota(await faixasDoCiclo(tx, alvo.cicloId), { ...registro, nota: dados.nota });
    const [linha] = await tx.insert(registroDeEstudo).values({ materiaId, ...registro, nota, dataHora }).returning({ id: registroDeEstudo.id });
    // O Tópico estudado só muda pela marca do Usuário (AD-051).
    if (registro.topicoId) await recalcularTopico(tx, registro.topicoId);
    const trecho = opcoes.cronometro;
    if (trecho) {
      // A trava do Cronômetro faz dois Registros do mesmo trecho (dois cliques, dois aparelhos) passarem um de cada vez.
      const [atual] = await tx
        .select({ registrado: cronometro.registradoSegundos, segundos: segundosAte(opcoes.agora ?? new Date()), iniciadoEm: cronometro.iniciadoEm, topicoId: cronometro.topicoId })
        .from(cronometro)
        .where(eq(cronometro.usuarioId, usuario.id))
        .for("update");
      const valido = atual && atual.iniciadoEm.getTime() === trecho.inicio && Number.isInteger(trecho.desde) && Number.isInteger(trecho.ate) && atual.registrado === trecho.desde && trecho.ate > trecho.desde && trecho.ate <= atual.segundos;
      if (!valido) throw new ValidacaoError(TEMPO_JA_REGISTRADO);
      if (trecho.modo === "parar") await tx.delete(cronometro).where(eq(cronometro.usuarioId, usuario.id));
      else
        await tx
          .update(cronometro)
          .set({
            registradoSegundos: trecho.desde + minutosDoTrecho(trecho.desde, trecho.ate).minutos * 60,
            // Só o Registro que estudou o Tópico da Revisão a cumpre; outra Matéria a deixa no Cronômetro.
            topicoId: registro.topicoId && registro.topicoId === atual.topicoId ? null : atual.topicoId,
          })
          .where(eq(cronometro.usuarioId, usuario.id));
    }
    const voltaFechada = await avaliarFechamentoDaVolta(tx, alvo.cicloId);
    return { id: linha.id, materia: alvo.nome, ciclo: alvo.cicloNome, voltaFechada };
  });
}
