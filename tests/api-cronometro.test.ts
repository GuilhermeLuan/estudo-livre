import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { adicionarEtapa, criarCiclo, iniciarCronometro, pausarCronometro, registrarEstudo, trechoDoCronometro } from "@/casos-de-uso";
import { responderCronometro } from "@/app/api/cronometro/responder";
import { authDeTeste, bancoDeTeste, cadastrar, limparBanco } from "./apoio";

const db = bancoDeTeste();
const auth = authDeTeste(db);
beforeEach(() => limparBanco(db));
afterAll(() => db.$client.end());

const SENHA = "senha-de-teste-123";

/** Entra como o Usuário e devolve os cabeçalhos com o cookie de sessão, como o navegador mandaria. */
async function comSessao(email: string): Promise<Headers> {
  const resposta = await auth.api.signInEmail({ body: { email, password: SENHA }, asResponse: true });
  const cookie = resposta.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  return new Headers({ cookie });
}

async function materiaDe(usuario: { id: string }) {
  const { id } = await criarCiclo(db, usuario, { nome: "TRT" });
  return (await adicionarEtapa(db, usuario, id, { nome: "Direito do Trabalho", cargaMinutos: 120 })).materiaId;
}

const ler = async (headers: Headers, agora?: Date) => {
  const resposta = await responderCronometro(db, auth, headers, agora);
  return { status: resposta.status, corpo: await resposta.json(), resposta };
};

describe("GET /api/cronometro", () => {
  it("depois de um Registro parcial, o Cronômetro segue rodando para a Extensão (critério 4)", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const materia = await materiaDe(ana);
    const agora = new Date();
    await iniciarCronometro(db, ana, materia, new Date(agora.getTime() - 20 * 60_000), null, 50);
    const trecho = await trechoDoCronometro(db, ana, agora);
    await registrarEstudo(db, ana, materia, { tipo: "Teoria", duracaoMinutos: trecho.duracaoMinutos }, { cronometro: trecho, agora });

    expect(await ler(await comSessao("ana@exemplo.com"))).toMatchObject({ status: 200, corpo: { rodando: true } });
  });

  it("Cronômetro rodando, Livre ou Pomodoro além da Meta, responde 200 rodando true", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const bia = await cadastrar(db, "bia@exemplo.com");
    const t0 = new Date();
    await iniciarCronometro(db, ana, await materiaDe(ana), t0);
    await iniciarCronometro(db, bia, await materiaDe(bia), new Date(t0.getTime() - 52 * 60_000), null, 50);
    expect(await ler(await comSessao("ana@exemplo.com"))).toMatchObject({ status: 200, corpo: { rodando: true } });
    expect(await ler(await comSessao("bia@exemplo.com"))).toMatchObject({ status: 200, corpo: { rodando: true } });
  });

  it("Cronômetro pausado responde 200 rodando false", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    await iniciarCronometro(db, ana, await materiaDe(ana));
    await pausarCronometro(db, ana);
    expect(await ler(await comSessao("ana@exemplo.com"))).toMatchObject({ status: 200, corpo: { rodando: false } });
  });

  it("sem Cronômetro responde 200 rodando false", async () => {
    await cadastrar(db, "ana@exemplo.com");
    const { status, corpo } = await ler(await comSessao("ana@exemplo.com"));
    expect({ status, corpo }).toEqual({ status: 200, corpo: { rodando: false } });
  });

  it("sem cookie ou com token inválido responde 401 Sem sessão, sem Location", async () => {
    await cadastrar(db, "ana@exemplo.com");
    for (const headers of [new Headers(), new Headers({ cookie: "better-auth.session_token=invalido.assinatura" })]) {
      const { status, corpo, resposta } = await ler(headers);
      expect({ status, corpo }).toEqual({ status: 401, corpo: { erro: "Sem sessão" } });
      expect(resposta.headers.get("location")).toBeNull();
    }
  });

  it("cada Usuário recebe o estado do próprio Cronômetro", async () => {
    const ana = await cadastrar(db, "ana@exemplo.com");
    const bia = await cadastrar(db, "bia@exemplo.com");
    await iniciarCronometro(db, ana, await materiaDe(ana));
    await iniciarCronometro(db, bia, await materiaDe(bia));
    await pausarCronometro(db, bia);
    expect((await ler(await comSessao("ana@exemplo.com"))).corpo).toEqual({ rodando: true });
    expect((await ler(await comSessao("bia@exemplo.com"))).corpo).toEqual({ rodando: false });
  });

  it("200 e 401 trazem Cache-Control no-store", async () => {
    await cadastrar(db, "ana@exemplo.com");
    expect((await ler(await comSessao("ana@exemplo.com"))).resposta.headers.get("cache-control")).toBe("no-store");
    expect((await ler(new Headers())).resposta.headers.get("cache-control")).toBe("no-store");
  });
});
