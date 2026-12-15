import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  adicionarEtapa,
  descartarCronometro,
  criarCiclo,
  criarTopico,
  iniciarCronometro,
  obterCronometro,
  pararCronometro,
  pausarCronometro,
  registrarEstudo,
  TEMPO_JA_REGISTRADO,
  trechoDoCronometro,
  ValidacaoError,
  type CronometroParado,
} from "@/casos-de-uso";
import { registroDeEstudo } from "@/db/schema";
import { bancoDeTeste, cadastrar, limparBanco } from "./apoio";

const db = bancoDeTeste();
beforeEach(() => limparBanco(db));
afterAll(() => db.$client.end());

const T0 = new Date("2026-10-01T12:00:00Z");
/** `segundos` depois de T0. */
const depois = (segundos: number) => new Date(T0.getTime() + segundos * 1000);
const min = (m: number, s = 0) => m * 60 + s;

/** Um Pomodoro de 50 min em Fundamentos, com Orientação a Objetos no mesmo Ciclo. */
async function pomodoro() {
  const ana = await cadastrar(db, "ana@exemplo.com");
  const { id } = await criarCiclo(db, ana, { nome: "TI" });
  const fundamentos = (await adicionarEtapa(db, ana, id, { nome: "Fundamentos de Programação", cargaMinutos: 60 })).materiaId;
  const oo = (await adicionarEtapa(db, ana, id, { nome: "Orientação a Objetos", cargaMinutos: 60 })).materiaId;
  await iniciarCronometro(db, ana, fundamentos, T0, null, 50);
  return { ana, fundamentos, oo };
}

/** Salva o Registro que o formulário do trecho mandaria, com a duração sugerida. */
const salvar = (ana: { id: string }, materiaId: string, trecho: CronometroParado, agora: Date, duracaoMinutos = trecho.duracaoMinutos) =>
  registrarEstudo(db, ana, materiaId, { tipo: "Exercícios", duracaoMinutos }, { cronometro: trecho, agora });

const registros = () => db.select({ materiaId: registroDeEstudo.materiaId, duracaoMinutos: registroDeEstudo.duracaoMinutos }).from(registroDeEstudo).orderBy(registroDeEstudo.dataHora);

describe("registrar e continuar: o trecho", () => {
  it("sugere o tempo desde o início, sem pausar o Cronômetro (critério 2)", async () => {
    const { ana, fundamentos } = await pomodoro();

    expect(await trechoDoCronometro(db, ana, depois(min(15, 20)))).toMatchObject({ modo: "continuar", materiaId: fundamentos, duracaoMinutos: 15, desde: 0, ate: min(15, 20) });
    expect(await obterCronometro(db, ana, depois(min(16)))).toMatchObject({ rodando: true, segundos: min(16) });
  });

  it("depois de um Registro, sugere o tempo desde o último (critério 2)", async () => {
    const { ana, fundamentos } = await pomodoro();
    await salvar(ana, fundamentos, await trechoDoCronometro(db, ana, depois(min(15))), depois(min(15, 30)));

    expect(await trechoDoCronometro(db, ana, depois(min(32, 40)))).toMatchObject({ duracaoMinutos: 18, desde: min(15), ate: min(32, 40) });
  });

  it("recusa com menos de 1 minuto a registrar (critério 13)", async () => {
    const { ana, fundamentos } = await pomodoro();
    await expect(trechoDoCronometro(db, ana, depois(59))).rejects.toThrow(ValidacaoError);
    expect(await trechoDoCronometro(db, ana, depois(60))).toMatchObject({ duracaoMinutos: 1 });

    await salvar(ana, fundamentos, await trechoDoCronometro(db, ana, depois(min(10))), depois(min(10)));
    await expect(trechoDoCronometro(db, ana, depois(min(10, 59)))).rejects.toThrow(ValidacaoError);
  });
});

describe("registrar e continuar: salvar", () => {
  it("grava o Registro e mantém o Cronômetro com o mesmo tempo e a mesma Meta (critérios 3, 15)", async () => {
    const { ana, fundamentos } = await pomodoro();
    const trecho = await trechoDoCronometro(db, ana, depois(min(15)));

    await salvar(ana, fundamentos, trecho, depois(min(15, 30)));

    expect(await registros()).toEqual([{ materiaId: fundamentos, duracaoMinutos: 15 }]);
    expect(await obterCronometro(db, ana, depois(min(20)))).toMatchObject({ rodando: true, segundos: min(20), metaMinutos: 50, registradoSegundos: min(15) });
  });

  it("mantém um Cronômetro pausado pausado (critério 3)", async () => {
    const { ana, fundamentos } = await pomodoro();
    await pausarCronometro(db, ana, depois(min(12)));

    await salvar(ana, fundamentos, await trechoDoCronometro(db, ana, depois(min(13))), depois(min(14)));

    expect(await obterCronometro(db, ana, depois(min(30)))).toMatchObject({ rodando: false, segundos: min(12), registradoSegundos: min(12) });
  });

  it("cancelar o formulário mantém o tempo para o próximo Registro (critério 5)", async () => {
    const { ana } = await pomodoro();
    await trechoDoCronometro(db, ana, depois(min(15)));

    expect(await trechoDoCronometro(db, ana, depois(min(20)))).toMatchObject({ duracaoMinutos: 20, desde: 0 });
  });

  it("grava em outra Matéria, escolhida no formulário (critério 11)", async () => {
    const { ana, fundamentos, oo } = await pomodoro();

    await salvar(ana, oo, await trechoDoCronometro(db, ana, depois(min(15))), depois(min(15)));

    expect(await registros()).toEqual([{ materiaId: oo, duracaoMinutos: 15 }]);
    expect(await obterCronometro(db, ana, depois(min(16)))).toMatchObject({ materiaId: fundamentos, rodando: true });
  });

  it("um Registro que falha na validação não avança o tempo registrado (critério 8)", async () => {
    const { ana, fundamentos } = await pomodoro();
    const trecho = await trechoDoCronometro(db, ana, depois(min(15)));

    await expect(salvar(ana, fundamentos, trecho, depois(min(15)), 0)).rejects.toThrow(ValidacaoError);

    expect(await obterCronometro(db, ana, depois(min(16)))).toMatchObject({ registradoSegundos: 0 });
    expect(await registros()).toEqual([]);
  });

  it("a duração digitada é gravada, e o trecho fecha pelos minutos sugeridos (Assumptions)", async () => {
    const { ana, fundamentos } = await pomodoro();

    await salvar(ana, fundamentos, await trechoDoCronometro(db, ana, depois(min(15))), depois(min(15)), 10);

    expect(await registros()).toEqual([{ materiaId: fundamentos, duracaoMinutos: 10 }]);
    expect(await obterCronometro(db, ana, depois(min(16)))).toMatchObject({ registradoSegundos: min(15) });
  });

  it("um Registro parcial com o Tópico da Revisão tira o Tópico do Cronômetro (critério 12)", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const { id } = await criarCiclo(db, ana, { nome: "TI" });
    const fundamentos = (await adicionarEtapa(db, ana, id, { nome: "Fundamentos de Programação", cargaMinutos: 60 })).materiaId;
    const { id: lacos } = await criarTopico(db, ana, fundamentos, { nome: "Laços" });
    await iniciarCronometro(db, ana, fundamentos, T0, lacos, 50);
    const trecho = await trechoDoCronometro(db, ana, depois(min(15)));
    expect(trecho.topicoId).toBe(lacos);

    await registrarEstudo(db, ana, fundamentos, { tipo: "Revisão", duracaoMinutos: 15, topicoId: lacos, questoes: 10, acertos: 8 }, { cronometro: trecho, agora: depois(min(15)) });

    expect(await obterCronometro(db, ana, depois(min(16)))).toMatchObject({ topicoId: null, rodando: true });
    expect(await trechoDoCronometro(db, ana, depois(min(20)))).toMatchObject({ topicoId: null });
  });

  it("um Registro parcial em outra Matéria mantém o Tópico da Revisão no Cronômetro (critério 12)", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const { id } = await criarCiclo(db, ana, { nome: "TI" });
    const fundamentos = (await adicionarEtapa(db, ana, id, { nome: "Fundamentos de Programação", cargaMinutos: 60 })).materiaId;
    const oo = (await adicionarEtapa(db, ana, id, { nome: "Orientação a Objetos", cargaMinutos: 60 })).materiaId;
    const { id: lacos } = await criarTopico(db, ana, fundamentos, { nome: "Laços" });
    await iniciarCronometro(db, ana, fundamentos, T0, lacos, 50);

    await salvar(ana, oo, await trechoDoCronometro(db, ana, depois(min(15))), depois(min(15)));

    expect(await obterCronometro(db, ana, depois(min(16)))).toMatchObject({ topicoId: lacos });
  });
});

describe("registrar e continuar: o mesmo tempo nunca entra em dois Registros", () => {
  it("o segundo clique no mesmo formulário é recusado (critério 6)", async () => {
    const { ana, fundamentos } = await pomodoro();
    const trecho = await trechoDoCronometro(db, ana, depois(min(15)));
    await salvar(ana, fundamentos, trecho, depois(min(15)));

    await expect(salvar(ana, fundamentos, trecho, depois(min(16)))).rejects.toThrow(new ValidacaoError(TEMPO_JA_REGISTRADO));

    expect(await registros()).toHaveLength(1);
  });

  it("dois formulários abertos em momentos diferentes: o segundo a salvar é recusado (critério 6)", async () => {
    const { ana, fundamentos, oo } = await pomodoro();
    const noCelular = await trechoDoCronometro(db, ana, depois(min(15)));
    const noNotebook = await trechoDoCronometro(db, ana, depois(min(20)));

    await salvar(ana, fundamentos, noCelular, depois(min(21)));
    await expect(salvar(ana, oo, noNotebook, depois(min(22)))).rejects.toThrow(new ValidacaoError(TEMPO_JA_REGISTRADO));

    expect(await registros()).toEqual([{ materiaId: fundamentos, duracaoMinutos: 15 }]);
  });

  it("Registrar e continuar num aparelho, depois Parar no outro com o trecho antigo: recusado (critério 6)", async () => {
    const { ana, fundamentos } = await pomodoro();
    const continuar = await trechoDoCronometro(db, ana, depois(min(15)));
    const parar = (await pararCronometro(db, ana, depois(min(20))))!;

    await salvar(ana, fundamentos, continuar, depois(min(21)));
    await expect(salvar(ana, fundamentos, parar, depois(min(22)))).rejects.toThrow(new ValidacaoError(TEMPO_JA_REGISTRADO));

    expect(await obterCronometro(db, ana, depois(min(23)))).toMatchObject({ registradoSegundos: min(15), segundos: min(20) });
  });

  it("dois salvamentos do mesmo trecho ao mesmo tempo gravam um só (critério 6)", async () => {
    const { ana, fundamentos } = await pomodoro();
    const trecho = await trechoDoCronometro(db, ana, depois(min(15)));

    const resultados = await Promise.allSettled([salvar(ana, fundamentos, trecho, depois(min(15))), salvar(ana, fundamentos, trecho, depois(min(15)))]);

    expect(resultados.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await registros()).toHaveLength(1);
  });

  it("recusa um `ate` além do tempo estudado ou que não passa de `desde` (critério 7)", async () => {
    const { ana, fundamentos } = await pomodoro();
    const agora = depois(min(15));
    const trecho = (ate: number, desde = 0): CronometroParado => ({ modo: "continuar", materiaId: fundamentos, topicoId: null, duracaoMinutos: 15, passouDoLimite: false, desde, ate, inicio: T0.getTime() });
    const recusa = new ValidacaoError(TEMPO_JA_REGISTRADO);

    await expect(salvar(ana, fundamentos, trecho(min(15) + 10), agora)).rejects.toThrow(recusa);
    await expect(salvar(ana, fundamentos, trecho(0), agora)).rejects.toThrow(recusa);
    await expect(salvar(ana, fundamentos, trecho(min(15), min(1)), agora)).rejects.toThrow(recusa);
    await expect(salvar(ana, fundamentos, trecho(Number.NaN), agora)).rejects.toThrow(recusa);
    expect(await registros()).toEqual([]);

    await salvar(ana, fundamentos, trecho(min(15)), agora);
    expect(await registros()).toHaveLength(1);
  });

  it("um formulário de um Cronômetro descartado não leva tempo do Cronômetro seguinte (Must never 1)", async () => {
    const { ana, fundamentos, oo } = await pomodoro();
    const doAntigo = await trechoDoCronometro(db, ana, depois(min(15, 20)));
    await descartarCronometro(db, ana);
    await iniciarCronometro(db, ana, oo, depois(min(16)), null, 50);

    await expect(salvar(ana, fundamentos, doAntigo, depois(min(32)))).rejects.toThrow(new ValidacaoError(TEMPO_JA_REGISTRADO));

    expect(await registros()).toEqual([]);
    expect(await obterCronometro(db, ana, depois(min(32)))).toMatchObject({ materiaId: oo, registradoSegundos: 0, segundos: min(16) });
  });

  it("sem Cronômetro, um Registro com trecho é recusado", async () => {
    const { ana, fundamentos } = await pomodoro();
    const parar = (await pararCronometro(db, ana, depois(min(20))))!;
    await salvar(ana, fundamentos, parar, depois(min(21)));

    await expect(salvar(ana, fundamentos, parar, depois(min(22)))).rejects.toThrow(new ValidacaoError(TEMPO_JA_REGISTRADO));
    expect(await registros()).toHaveLength(1);
  });
});

describe("registrar e continuar: parar depois de Registros parciais", () => {
  it("Parar sugere só o tempo não registrado e, ao salvar, encerra o Cronômetro (critério 9)", async () => {
    const { ana, fundamentos, oo } = await pomodoro();
    await salvar(ana, fundamentos, await trechoDoCronometro(db, ana, depois(min(15))), depois(min(15)));
    await salvar(ana, oo, await trechoDoCronometro(db, ana, depois(min(32))), depois(min(32)));

    const parado = (await pararCronometro(db, ana, depois(min(50))))!;
    expect(parado).toMatchObject({ modo: "parar", duracaoMinutos: 18, desde: min(32), ate: min(50) });
    await salvar(ana, fundamentos, parado, depois(min(51)));

    expect(await obterCronometro(db, ana, depois(min(52)))).toBeNull();
    expect((await registros()).map((r) => r.duracaoMinutos).toSorted()).toEqual([15, 17, 18]);
  });

  it("o arredondamento de cada trecho passa para o próximo: a soma fecha com o tempo estudado (critério 16)", async () => {
    const { ana, fundamentos } = await pomodoro();
    await salvar(ana, fundamentos, await trechoDoCronometro(db, ana, depois(min(15, 20))), depois(min(15, 20)));
    await salvar(ana, fundamentos, await trechoDoCronometro(db, ana, depois(min(32, 40))), depois(min(32, 40)));
    const parado = (await pararCronometro(db, ana, depois(min(50))))!;
    await salvar(ana, fundamentos, parado, depois(min(50)));

    // Trechos de 15:20, 17:20 e 17:20; arredondados um a um dariam 15 + 17 + 17 = 49.
    const duracoes = (await registros()).map((r) => r.duracaoMinutos);
    expect(duracoes.reduce((a, b) => a + b)).toBe(50);
    expect(duracoes.toSorted()).toEqual([15, 17, 18]);
  });

  it("sem 1 minuto a registrar depois de um Registro parcial, Parar encerra sem registro (critério 14)", async () => {
    const { ana, fundamentos } = await pomodoro();
    await salvar(ana, fundamentos, await trechoDoCronometro(db, ana, depois(min(49, 40))), depois(min(49, 40)));

    expect(await pararCronometro(db, ana, depois(min(50, 20)))).toBeNull();

    expect(await obterCronometro(db, ana, depois(min(51)))).toBeNull();
    expect(await registros()).toHaveLength(1);
  });

  it("sem Registro parcial, Parar com menos de 1 minuto ainda abre o registro de 1 minuto, como antes", async () => {
    const { ana } = await pomodoro();
    expect(await pararCronometro(db, ana, depois(20))).toMatchObject({ duracaoMinutos: 1 });
  });
});
