import { eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { ciclo, materia, registroDeEstudo } from "@/db/schema";
import { FUSO, hojeEmBrasilia } from "@/dia";
import { montarSequencia, type Sequencia } from "@/sequencia";
import type { Usuario } from "./usuario";

/**
 * A Sequência e o mapa de calor do Usuário, derivados dos Registros de estudo de todos os Ciclos
 * (inclusive os arquivados: o histórico não some ao arquivar). Uma leitura só, no fuso de Brasília.
 */
export async function obterSequencia(db: Db, usuario: Usuario): Promise<Sequencia> {
  const linhas = await db
    .select({
      dia: sql<string>`to_char(${registroDeEstudo.dataHora} at time zone ${FUSO}, 'YYYY-MM-DD')`,
      minutos: sql<number>`sum(${registroDeEstudo.duracaoMinutos})::int`,
    })
    .from(registroDeEstudo)
    .innerJoin(materia, eq(materia.id, registroDeEstudo.materiaId))
    .innerJoin(ciclo, eq(ciclo.id, materia.cicloId))
    .where(eq(ciclo.usuarioId, usuario.id))
    // Agrupa pela 1ª coluna (o dia): repetir a expressão geraria parâmetros distintos no group by.
    .groupBy(sql`1`);
  return montarSequencia(linhas, hojeEmBrasilia());
}
