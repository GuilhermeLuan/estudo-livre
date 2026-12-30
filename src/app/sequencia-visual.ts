import type { SemanaDaSequencia } from "@/sequencia";

/** Semanas do mapa no PWA; no computador são as 26 de `SEMANAS_NO_MAPA`. */
export const SEMANAS_NO_CELULAR = 18;

export const MESES_ABREVIADOS = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];
export const DIAS_DA_SEMANA = ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"];

export type NivelDeEstudo = 0 | 1 | 2 | 3 | 4;
export const COR_DO_NIVEL: Record<NivelDeEstudo, string> = {
  0: "bg-sequencia-nivel-0",
  1: "bg-sequencia-nivel-1",
  2: "bg-sequencia-nivel-2",
  3: "bg-sequencia-nivel-3",
  4: "bg-sequencia-nivel-4",
};

/** 0 = sem estudo; 1 = até 59 min; 2 = 1h–1h59; 3 = 2h–2h59; 4 = 3h ou mais. */
export function nivelDoDia(minutos: number): NivelDeEstudo {
  if (minutos <= 0) return 0;
  if (minutos < 60) return 1;
  if (minutos < 120) return 2;
  if (minutos < 180) return 3;
  return 4;
}

/** 0 = segunda, ..., 6 = domingo. */
export function indiceDoDiaDaSemana(dia: string): number {
  return (new Date(`${dia}T00:00:00Z`).getUTCDay() + 6) % 7;
}

/**
 * Rótulos de mês do mapa, na coluna em que o mês começa. Um primeiro mês com menos de 14 dias
 * visíveis fica sem rótulo para não espremer dois nomes; `indiceInicial` recorta as semanas do celular.
 */
export function rotulosDeMeses(semanas: SemanaDaSequencia[], indiceInicial = 0): { coluna: number; rotulo: string }[] {
  const dias = semanas.slice(indiceInicial).flatMap((semana, coluna) => semana.dias.map((d) => ({ dia: d.dia, coluna })));
  const vistos = new Set<string>();
  const rotulos: { coluna: number; rotulo: string }[] = [];
  for (const { dia, coluna } of dias) {
    const mes = dia.slice(0, 7);
    if (vistos.has(mes)) continue;
    vistos.add(mes);
    const diasNoMes = dias.filter((d) => d.dia.startsWith(mes)).length;
    if (vistos.size === 1 && diasNoMes < 14) continue;
    rotulos.push({ coluna, rotulo: MESES_ABREVIADOS[Number(dia.slice(5, 7)) - 1] });
  }
  return rotulos;
}

const FORMATO_CURTO = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });
const FORMATO_LONGO = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** "16 de nov." para o tooltip e "16 de novembro de 2026" para o leitor de tela. */
export const formatarDiaCurto = (dia: string) => FORMATO_CURTO.format(new Date(`${dia}T12:00:00Z`));
export const formatarDiaLongo = (dia: string) => FORMATO_LONGO.format(new Date(`${dia}T12:00:00Z`));
