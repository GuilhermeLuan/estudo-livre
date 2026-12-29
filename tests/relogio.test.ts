import { describe, expect, it } from "vitest";
import { lerCronometro, totalDaLeitura } from "@/app/relogio";
import type { CronometroAtivo } from "@/casos-de-uso";

const ativo = (segundos: number, rodando = true, inicio = 0): CronometroAtivo => ({
  materiaId: "m",
  materia: "Português",
  cicloId: "c",
  ciclo: "TRF",
  topicoId: null,
  segundos,
  rodando,
  metaMinutos: null,
  registradoSegundos: 0,
  iniciadoEm: new Date(inicio),
});

describe("o relógio do Cronômetro entre as leituras do servidor", () => {
  it("anda sozinho enquanto roda e fica parado na pausa", () => {
    expect(totalDaLeitura(lerCronometro(ativo(10), undefined, 0), 3_900)).toBe(13);
    expect(totalDaLeitura(lerCronometro(ativo(10, false), undefined, 0), 3_900)).toBe(10);
  });

  it("a folga de rede não faz o tempo voltar, nem ao pausar", () => {
    const antes = lerCronometro(ativo(10), undefined, 0);
    expect(totalDaLeitura(lerCronometro(ativo(24), antes, 15_000), 15_000)).toBe(25);
    expect(totalDaLeitura(lerCronometro(ativo(24, false), antes, 15_000), 20_000)).toBe(25);
  });

  it("uma correção de verdade, ou outro Cronômetro, vale o que o servidor diz", () => {
    const antes = lerCronometro(ativo(10), undefined, 0);
    expect(totalDaLeitura(lerCronometro(ativo(12), antes, 15_000), 15_000)).toBe(12);
    expect(totalDaLeitura(lerCronometro(ativo(0, true, 1), lerCronometro(ativo(1), undefined, 0), 0), 0)).toBe(0);
  });
});
