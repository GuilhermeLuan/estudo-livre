import { eq } from "drizzle-orm";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { adicionarEtapa, arquivarCiclo, criarCiclo, editarRegistro, excluirRegistro, obterSequencia, registrarEstudo } from "@/casos-de-uso";
import { registroDeEstudo } from "@/db/schema";
import { montarSequencia } from "@/sequencia";
import { bancoDeTeste, cadastrar, limparBanco } from "./apoio";

const db = bancoDeTeste();
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-11-17T15:00:00-03:00") }); // terça-feira
  return limparBanco(db);
});
afterEach(() => vi.useRealTimers());
afterAll(() => db.$client.end());

const estudo = { tipo: "Teoria" } as const;

async function cicloCom(usuario: { id: string }, nome = "TRF") {
  const { id } = await criarCiclo(db, usuario, { nome });
  const { materiaId } = await adicionarEtapa(db, usuario, id, { nome: "Português", cargaMinutos: 6000 });
  return { cicloId: id, materiaId };
}

const sequenciaDe = (usuario: { id: string }) => obterSequencia(db, usuario);
const diaDoMapa = (sequencia: Awaited<ReturnType<typeof obterSequencia>>, dia: string) => sequencia.semanas.flatMap((s) => s.dias).find((d) => d.dia === dia);

describe("obterSequencia", () => {
  it("sem Registros, zera tudo e devolve as 26 semanas da mais antiga até a semana de hoje", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    await cicloCom(ana);

    const sequencia = await sequenciaDe(ana);

    expect(sequencia).toMatchObject({ diasSeguidos: 0, melhorSequencia: 0, hojeConta: false, hoje: "2026-11-17" });
    expect(sequencia.semanas).toHaveLength(26);
    expect(sequencia.semanas[0].inicio).toBe("2026-05-25");
    expect(sequencia.semanas[0].dias.map((d) => d.dia)).toEqual(["2026-05-25", "2026-05-26", "2026-05-27", "2026-05-28", "2026-05-29", "2026-05-30", "2026-05-31"]);
    expect(sequencia.semanas[25].inicio).toBe("2026-11-16");
    expect(sequencia.semanas.flatMap((s) => s.dias)).toHaveLength(26 * 7);
    expect(sequencia.semanas.flatMap((s) => s.dias).every((d) => d.minutos === 0)).toBe(true);
  });

  it("conta dias consecutivos até hoje e a melhor sequência de todo o histórico", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const { materiaId } = await cicloCom(ana);
    for (const dia of ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-11-14", "2026-11-15", "2026-11-16", "2026-11-17"])
      await registrarEstudo(db, ana, materiaId, { ...estudo, duracaoMinutos: 30, dia });

    const sequencia = await sequenciaDe(ana);

    expect(sequencia).toMatchObject({ diasSeguidos: 4, melhorSequencia: 5, hojeConta: true });
    // A sequência de janeiro fica fora do mapa, mas continua sendo a melhor.
    expect(diaDoMapa(sequencia, "2026-01-05")).toBeUndefined();
    expect(sequencia.semanas[0].dias[0].minutos).toBe(0);
    expect(diaDoMapa(sequencia, "2026-11-17")?.minutos).toBe(30);
  });

  it("sem registro hoje, mantém a sequência de ontem; se ontem também não teve, a sequência atual é zero", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const { materiaId } = await cicloCom(ana);
    for (const dia of ["2026-11-10", "2026-11-11", "2026-11-12", "2026-11-13", "2026-11-14", "2026-11-15", "2026-11-16"])
      await registrarEstudo(db, ana, materiaId, { ...estudo, duracaoMinutos: 20, dia });

    const pendente = await sequenciaDe(ana);
    expect(pendente).toMatchObject({ diasSeguidos: 7, melhorSequencia: 7, hojeConta: false });
    expect(diaDoMapa(pendente, "2026-11-17")?.minutos).toBe(0);

    await registrarEstudo(db, ana, materiaId, { ...estudo, duracaoMinutos: 20 });
    expect(await sequenciaDe(ana)).toMatchObject({ diasSeguidos: 8, melhorSequencia: 8, hojeConta: true });
  });

  it("zera a sequência atual quando nem ontem nem hoje têm estudo, sem apagar a melhor", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const { materiaId } = await cicloCom(ana);
    for (const dia of ["2026-11-10", "2026-11-11"]) await registrarEstudo(db, ana, materiaId, { ...estudo, duracaoMinutos: 30, dia });

    expect(await sequenciaDe(ana)).toMatchObject({ diasSeguidos: 0, melhorSequencia: 2, hojeConta: false });
  });

  it("soma vários Registros no mesmo dia, inclusive de Ciclos diferentes e de outro Ciclo arquivado; ignora outro Usuário", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const bia = await cadastrar(db, "bia@exemplo.com");
    const a = await cicloCom(ana, "A");
    const b = await cicloCom(ana, "B");
    const daBia = await cicloCom(bia);
    await registrarEstudo(db, ana, a.materiaId, { ...estudo, duracaoMinutos: 50, dia: "2026-11-16" });
    await registrarEstudo(db, ana, b.materiaId, { ...estudo, duracaoMinutos: 70, dia: "2026-11-16" });
    await registrarEstudo(db, bia, daBia.materiaId, { ...estudo, duracaoMinutos: 300, dia: "2026-11-17" });
    await arquivarCiclo(db, ana, b.cicloId);

    const sequencia = await sequenciaDe(ana);
    expect(sequencia).toMatchObject({ diasSeguidos: 1, melhorSequencia: 1, hojeConta: false });
    expect(diaDoMapa(sequencia, "2026-11-16")?.minutos).toBe(120);
    expect(diaDoMapa(sequencia, "2026-11-17")?.minutos).toBe(0);
  });

  it("conta o dia de Brasília: 23h50 de ontem ainda é ontem", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const { materiaId } = await cicloCom(ana);
    const { id } = await registrarEstudo(db, ana, materiaId, { ...estudo, duracaoMinutos: 45, dia: "2026-11-16" });
    await db.update(registroDeEstudo).set({ dataHora: new Date("2026-11-16T23:50:00-03:00") }).where(eq(registroDeEstudo.id, id));

    const sequencia = await sequenciaDe(ana);
    expect(sequencia).toMatchObject({ diasSeguidos: 1, hojeConta: false });
    expect(diaDoMapa(sequencia, "2026-11-16")?.minutos).toBe(45);
    expect(diaDoMapa(sequencia, "2026-11-17")?.minutos).toBe(0);
  });

  it("editar a data ou excluir um Registro recalcula a Sequência", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const { materiaId } = await cicloCom(ana);
    const { id } = await registrarEstudo(db, ana, materiaId, { ...estudo, duracaoMinutos: 30 });

    expect(await sequenciaDe(ana)).toMatchObject({ diasSeguidos: 1, melhorSequencia: 1, hojeConta: true });

    await editarRegistro(db, ana, id, materiaId, { ...estudo, duracaoMinutos: 30, dia: "2026-11-16" });
    expect(await sequenciaDe(ana)).toMatchObject({ diasSeguidos: 1, melhorSequencia: 1, hojeConta: false });

    await excluirRegistro(db, ana, id);
    expect(await sequenciaDe(ana)).toMatchObject({ diasSeguidos: 0, melhorSequencia: 0, hojeConta: false });
  });
});

describe("montarSequencia", () => {
  it("ignora dias futuros, soma minutos repetidos e monta as semanas de segunda a domingo", () => {
    const sequencia = montarSequencia(
      [
        { dia: "2026-11-15", minutos: 20 },
        { dia: "2026-11-15", minutos: 30 },
        { dia: "2026-11-16", minutos: 45 },
        { dia: "2026-11-17", minutos: 0 },
        { dia: "2026-11-18", minutos: 99 },
      ],
      "2026-11-17",
    );

    expect(sequencia).toMatchObject({ diasSeguidos: 2, melhorSequencia: 2, hojeConta: false });
    expect(sequencia.semanas.at(-1)?.dias.map((d) => [d.dia, d.minutos])).toEqual([
      ["2026-11-16", 45],
      ["2026-11-17", 0],
      ["2026-11-18", 0],
      ["2026-11-19", 0],
      ["2026-11-20", 0],
      ["2026-11-21", 0],
      ["2026-11-22", 0],
    ]);
    expect(sequencia.semanas.at(-2)?.dias[6]).toEqual({ dia: "2026-11-15", minutos: 50 });
  });

  it("conta a sequência que cruza a virada de mês e de ano", () => {
    const sequencia = montarSequencia(
      ["2025-12-30", "2025-12-31", "2026-01-01", "2026-01-02"].map((dia) => ({ dia, minutos: 30 })),
      "2026-01-02",
    );
    expect(sequencia).toMatchObject({ diasSeguidos: 4, melhorSequencia: 4, hojeConta: true });
  });
});
