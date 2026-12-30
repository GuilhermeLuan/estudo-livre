import { describe, expect, it } from "vitest";
import { formatarDiaCurto, formatarDiaLongo, indiceDoDiaDaSemana, nivelDoDia, rotulosDeMeses } from "@/app/sequencia-visual";
import { montarSequencia } from "@/sequencia";

const vazia = () => montarSequencia([], "2026-11-17");

describe("mapa de calor da Sequência", () => {
  it("classifica o tempo estudado do dia em cinco níveis", () => {
    expect([0, 1, 59, 60, 119, 120, 179, 180, 600].map(nivelDoDia)).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("mostra os meses do computador e os quatro meses do celular, sem espremer o primeiro mês parcial", () => {
    const semanas = vazia().semanas;
    expect(rotulosDeMeses(semanas)).toEqual([
      { coluna: 1, rotulo: "jun." },
      { coluna: 5, rotulo: "jul." },
      { coluna: 9, rotulo: "ago." },
      { coluna: 14, rotulo: "set." },
      { coluna: 18, rotulo: "out." },
      { coluna: 22, rotulo: "nov." },
    ]);
    // No celular, o mapa começa na 9ª semana (20/07): julho tem 12 dias visíveis e fica sem rótulo.
    expect(rotulosDeMeses(semanas, 8)).toEqual([
      { coluna: 1, rotulo: "ago." },
      { coluna: 6, rotulo: "set." },
      { coluna: 10, rotulo: "out." },
      { coluna: 14, rotulo: "nov." },
    ]);
  });

  it("a semana começa na segunda e as datas têm rótulo curto e longo em pt-BR", () => {
    expect(indiceDoDiaDaSemana("2026-11-16")).toBe(0);
    expect(indiceDoDiaDaSemana("2026-11-17")).toBe(1);
    expect(indiceDoDiaDaSemana("2026-11-22")).toBe(6);
    expect(formatarDiaCurto("2026-11-16")).toBe("16 de nov.");
    expect(formatarDiaLongo("2026-11-16")).toBe("16 de novembro de 2026");
  });
});
