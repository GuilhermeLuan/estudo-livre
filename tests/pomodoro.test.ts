import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { adicionarEtapa, criarCiclo, iniciarCronometro, obterConfiguracao, obterCronometro, pararCronometro, salvarMetaPadrao, ValidacaoError } from "@/casos-de-uso";
import { bancoDeTeste, cadastrar, limparBanco } from "./apoio";

const db = bancoDeTeste();
beforeEach(() => limparBanco(db));
afterAll(() => db.$client.end());

const T0 = new Date("2026-10-01T12:00:00Z");
const depois = (segundos: number) => new Date(T0.getTime() + segundos * 1000);

async function materiaDe(usuario: { id: string }) {
  const { id } = await criarCiclo(db, usuario, { nome: "TRT" });
  return (await adicionarEtapa(db, usuario, id, { nome: "Direito do Trabalho", cargaMinutos: 120 })).materiaId;
}

describe("pomodoro: a Meta do Cronômetro", () => {
  it("iniciar com Meta de 50 min a guarda no Cronômetro", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    await iniciarCronometro(db, ana, await materiaDe(ana), T0, null, 50);
    expect(await obterCronometro(db, ana, depois(60))).toMatchObject({ metaMinutos: 50, segundos: 60 });
  });

  it("Meta que não é 30 nem 50 é recusada e nada é criado", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    await expect(iniciarCronometro(db, ana, await materiaDe(ana), T0, null, 25)).rejects.toBeInstanceOf(ValidacaoError);
    expect(await obterCronometro(db, ana, T0)).toBeNull();
  });

  it("passar da Meta não para o Cronômetro: o registro sugere o tempo real", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    await iniciarCronometro(db, ana, await materiaDe(ana), T0, null, 30);
    expect(await pararCronometro(db, ana, depois(42 * 60))).toMatchObject({ duracaoMinutos: 42 });
  });
});

describe("configurações: modo padrão do Iniciar", () => {
  it("quem nunca salvou fica no modo Livre", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    expect(await obterConfiguracao(db, ana)).toEqual({ metaPadraoMinutos: null });
  });

  it("salvar troca o padrão, e salvar de novo sobrescreve", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const bia = await cadastrar(db, "bia@exemplo.com");
    await salvarMetaPadrao(db, ana, 50);
    await salvarMetaPadrao(db, ana, 30);
    expect(await obterConfiguracao(db, ana)).toEqual({ metaPadraoMinutos: 30 });
    expect(await obterConfiguracao(db, bia)).toEqual({ metaPadraoMinutos: null });
    await salvarMetaPadrao(db, ana, null);
    expect(await obterConfiguracao(db, ana)).toEqual({ metaPadraoMinutos: null });
  });

  it("padrão inválido é recusado", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    await expect(salvarMetaPadrao(db, ana, 45)).rejects.toBeInstanceOf(ValidacaoError);
  });
});
