import type { CronometroAtivo } from "@/casos-de-uso";

/** O que o servidor disse do Cronômetro e quando este aparelho o leu: daí o relógio anda sozinho. */
export type Leitura = { ativo: CronometroAtivo | null; segundos: number; em: number };

/** Diferença, em segundos, que é só arredondamento ou rede, e não uma correção de verdade. */
const FOLGA = 2;

export const totalDaLeitura = ({ ativo, segundos, em }: Leitura, agora = Date.now()) => segundos + (ativo?.rodando ? Math.max(0, Math.floor((agora - em) / 1000)) : 0);

/** Reancora o relógio numa leitura nova; no mesmo Cronômetro, a folga de rede não faz o tempo andar para trás. */
export function lerCronometro(ativo: CronometroAtivo | null, antes?: Leitura, em = Date.now()): Leitura {
  const segundos = ativo?.segundos ?? 0;
  const mesmo = !!ativo && ativo.iniciadoEm.getTime() === antes?.ativo?.iniciadoEm.getTime();
  const adiantado = mesmo ? totalDaLeitura(antes!, em) - segundos : 0;
  return { ativo, em, segundos: adiantado > 0 && adiantado <= FOLGA ? segundos + adiantado : segundos };
}
