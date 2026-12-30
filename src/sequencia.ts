import { segundaDaSemana, somarDias } from "@/dia";

/** Semanas do mapa de calor no computador; no celular o cartão mostra as últimas 18. */
export const SEMANAS_NO_MAPA = 26;
export const DIAS_POR_SEMANA = 7;

export type DiaDaSequencia = { dia: string; minutos: number };
export type SemanaDaSequencia = { inicio: string; dias: DiaDaSequencia[] };

export type Sequencia = {
  diasSeguidos: number;
  melhorSequencia: number;
  hojeConta: boolean;
  /** O dia de hoje em Brasília (AAAA-MM-DD), o mesmo usado nas contas e no mapa. */
  hoje: string;
  /** Sempre SEMANAS_NO_MAPA semanas, da mais antiga à semana de hoje; cada uma de segunda a domingo. */
  semanas: SemanaDaSequencia[];
};

/**
 * Monta a Sequência a partir do total estudado por dia (AAAA-MM-DD em Brasília).
 * `diasSeguidos` conta os dias consecutivos até hoje; sem estudo hoje, ainda vale a sequência que termina ontem.
 * `melhorSequencia` considera todos os dias até hoje, inclusive os que estão fora da janela do mapa.
 */
export function montarSequencia(registros: { dia: string; minutos: number }[], hoje: string): Sequencia {
  const porDia = new Map<string, number>();
  for (const { dia, minutos } of registros) {
    if (dia > hoje || minutos <= 0) continue;
    porDia.set(dia, (porDia.get(dia) ?? 0) + minutos);
  }

  let melhorSequencia = 0;
  let corrente = 0;
  let anterior: string | null = null;
  for (const dia of [...porDia.keys()].sort()) {
    corrente = anterior !== null && somarDias(anterior, 1) === dia ? corrente + 1 : 1;
    if (corrente > melhorSequencia) melhorSequencia = corrente;
    anterior = dia;
  }

  const ancora = porDia.has(hoje) ? hoje : somarDias(hoje, -1);
  let diasSeguidos = 0;
  for (let dia = ancora; porDia.has(dia); dia = somarDias(dia, -1)) diasSeguidos++;

  const primeiraSemana = somarDias(segundaDaSemana(hoje), -7 * (SEMANAS_NO_MAPA - 1));
  const semanas = Array.from({ length: SEMANAS_NO_MAPA }, (_, semana) => {
    const inicio = somarDias(primeiraSemana, 7 * semana);
    return {
      inicio,
      dias: Array.from({ length: DIAS_POR_SEMANA }, (_, diaDaSemana) => {
        const dia = somarDias(inicio, diaDaSemana);
        return { dia, minutos: porDia.get(dia) ?? 0 };
      }),
    };
  });

  return { diasSeguidos, melhorSequencia, hojeConta: porDia.has(hoje), hoje, semanas };
}
