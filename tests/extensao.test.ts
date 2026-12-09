import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import {
  abasParaBloquear, adicionarSite, DISTRATORES_COMUNS, importarDistratores, interpretarLeitura, paginaDeBloqueioDa, regrasDeBloqueio,
  removerSite, salvarEndereco, SITES_PADRAO, statusDasOpcoes, urlBloqueada,
} from "../extensao/regras.js";
import { gerarTokens } from "../scripts/tokens-da-extensao.mjs";

describe("regras de bloqueio", () => {
  it("bloqueando, uma regra por site leva à página de bloqueio com o domínio", () => {
    const pagina = "chrome-extension://abc/bloqueio.html";
    const regra = (id: number, dominio: string) => ({
      id, priority: 1,
      action: { type: "redirect", redirect: { regexSubstitution: `${pagina}?site=\\1` } },
      condition: { regexFilter: "^https?://([^/:?#]+).*$", requestDomains: [dominio], resourceTypes: ["main_frame"] },
    });
    expect(regrasDeBloqueio(["instagram.com", "reddit.com"], true, pagina)).toEqual([regra(1, "instagram.com"), regra(2, "reddit.com")]);
  });

  it("a página de bloqueio recebe o host tentado, não o Site bloqueado da lista", () => {
    const pagina = "chrome-extension://abc/bloqueio.html";
    // Como o navegador: troca só o trecho que o regexFilter casa pelo regexSubstitution (\1 = host tentado).
    const [regra] = regrasDeBloqueio(["reddit.com"], true, pagina);
    const redirecionar = (url: string) => url.replace(new RegExp(regra.condition.regexFilter), regra.action.redirect.regexSubstitution.replace("\\1", "$1"));
    expect(redirecionar("https://old.reddit.com/r/brasil?x=1")).toBe(`${pagina}?site=old.reddit.com`);
    expect(redirecionar("http://reddit.com:8080/")).toBe(`${pagina}?site=reddit.com`);
    expect(paginaDeBloqueioDa("https://www.instagram.com/p/1", pagina)).toBe(`${pagina}?site=www.instagram.com`);
  });

  it("casa o domínio e seus subdomínios, nunca outro domínio nem o caminho", () => {
    const lista = ["instagram.com"];
    expect(urlBloqueada("https://www.instagram.com/reels", lista)).toBe(true);
    expect(urlBloqueada("https://instagram.com", lista)).toBe(true);
    expect(urlBloqueada("https://notinstagram.com", lista)).toBe(false);
    expect(urlBloqueada("https://example.com/instagram.com", lista)).toBe(false);
    expect(urlBloqueada("chrome://extensions", lista)).toBe(false);
  });

  it("liberado, nenhuma regra", () => {
    expect(regrasDeBloqueio(["instagram.com", "reddit.com"], false, "chrome-extension://abc/bloqueio.html")).toEqual([]);
  });

  it("escolhe só as abas abertas em Sites bloqueados", () => {
    const abas = [
      { id: 1, url: "https://www.instagram.com/p/1" },
      { id: 2, url: "https://example.com" },
      { id: 3, url: "https://old.reddit.com/r/brasil" },
      { id: 4 },
    ];
    expect(abasParaBloquear(abas, ["instagram.com", "reddit.com"])).toEqual([1, 3]);
  });
});

describe("leitura do estado", () => {
  it("cada resposta vira estado, bloqueio e aviso", () => {
    expect(interpretarLeitura({ semEndereco: true })).toEqual({ estado: "sem-endereco", bloquear: false, aviso: "Configure o endereço do Estudo Livre" });
    expect(interpretarLeitura({ status: 401, corpo: { erro: "Sem sessão" } })).toEqual({ estado: "sem-sessao", bloquear: false, aviso: "Entre no Estudo Livre" });
    expect(interpretarLeitura({ status: 500, corpo: null })).toEqual({ estado: "fora-do-ar", bloquear: false, aviso: "Estudo Livre fora do ar" });
    expect(interpretarLeitura({ erroDeRede: true })).toEqual({ estado: "fora-do-ar", bloquear: false, aviso: "Estudo Livre fora do ar" });
    expect(interpretarLeitura({ status: 0, corpo: null })).toEqual({ estado: "fora-do-ar", bloquear: false, aviso: "Estudo Livre fora do ar" });
    expect(interpretarLeitura({ status: 200, corpo: "<html>" })).toEqual({ estado: "fora-do-ar", bloquear: false, aviso: "Estudo Livre fora do ar" });
    expect(interpretarLeitura({ status: 200, corpo: { rodando: true } })).toEqual({ estado: "bloqueando", bloquear: true, aviso: null });
    expect(interpretarLeitura({ status: 200, corpo: { rodando: false } })).toEqual({ estado: "liberado", bloquear: false, aviso: null });
  });
});

describe("opções", () => {
  it("a lista padrão tem instagram.com, reddit.com, x.com e twitter.com", () => {
    expect(SITES_PADRAO).toEqual(["instagram.com", "reddit.com", "x.com", "twitter.com"]);
  });

  it("o status mostra o Chip e o texto de cada estado", () => {
    const liberadoAte = "Os sites ficam liberados até o Estudo Livre responder.";
    expect(statusDasOpcoes("bloqueando")).toEqual({ cor: "lime", chip: "Bloqueando", texto: "Cronômetro rodando: os sites abaixo estão bloqueados." });
    expect(statusDasOpcoes("liberado")).toEqual({ cor: "neutral", chip: "Liberado", texto: "Cronômetro parado ou pausado: os sites estão liberados." });
    expect(statusDasOpcoes("sem-sessao")).toEqual({ cor: "rose", chip: "Entre no Estudo Livre", texto: "Sem sessão no Estudo Livre: os sites ficam liberados até você entrar." });
    expect(statusDasOpcoes("sem-endereco")).toEqual({ cor: "rose", chip: "Configure o endereço do Estudo Livre", texto: liberadoAte });
    expect(statusDasOpcoes("fora-do-ar")).toEqual({ cor: "rose", chip: "Estudo Livre fora do ar", texto: liberadoAte });
  });

  it("salvar endereço pede a permissão, salva a origem e lê o estado", async () => {
    const pedirPermissao = vi.fn(async () => true), salvar = vi.fn(async () => {}), ler = vi.fn(async () => {});
    expect(await salvarEndereco("  http://100.87.56.61:3100/hoje ", { pedirPermissao, salvar, ler })).toEqual({ origem: "http://100.87.56.61:3100" });
    expect(pedirPermissao).toHaveBeenCalledWith("http://100.87.56.61:3100/*");
    expect(salvar).toHaveBeenCalledWith("http://100.87.56.61:3100");
    expect(ler).toHaveBeenCalledTimes(1);
  });

  it("endereço inválido é recusado e nada é salvo", async () => {
    for (const texto of ["100.87.56.61:3100", "ftp://estudo.local", "", "estudo livre"]) {
      const pedirPermissao = vi.fn(async () => true), salvar = vi.fn(async () => {}), ler = vi.fn(async () => {});
      expect(await salvarEndereco(texto, { pedirPermissao, salvar, ler })).toEqual({ erro: "Informe o endereço completo, como http://100.87.56.61:3100." });
      expect(pedirPermissao).not.toHaveBeenCalled();
      expect(salvar).not.toHaveBeenCalled();
    }
  });

  it("permissão negada não salva e explica", async () => {
    const salvar = vi.fn(async () => {}), ler = vi.fn(async () => {});
    expect(await salvarEndereco("https://estudo.exemplo.com", { pedirPermissao: async () => false, salvar, ler }))
      .toEqual({ erro: "Sem a permissão, a extensão não consegue ler o Cronômetro." });
    expect(salvar).not.toHaveBeenCalled();
    expect(ler).not.toHaveBeenCalled();
  });

  it("adicionar guarda só o domínio", () => {
    expect(adicionarSite(["instagram.com"], "https://www.YouTube.com/watch?v=1")).toEqual({ lista: ["instagram.com", "youtube.com"] });
    expect(adicionarSite([], "news.ycombinator.com")).toEqual({ lista: ["news.ycombinator.com"] });
    expect(adicionarSite([], "tiktok.com/")).toEqual({ lista: ["tiktok.com"] });
    expect(adicionarSite([], "http://localhost.exemplo.com:8080/a")).toEqual({ lista: ["localhost.exemplo.com"] });
  });

  it("site repetido ou inválido não entra e explica", () => {
    expect(adicionarSite(["instagram.com"], "Instagram.com")).toEqual({ erro: "Esse site já está na lista." });
    expect(adicionarSite(["instagram.com"], "www.instagram.com")).toEqual({ erro: "Esse site já está na lista." });
    for (const texto of ["exemplo", "", "   ", "exem plo.com", "https://"]) {
      expect(adicionarSite([], texto)).toEqual({ erro: "Informe um site, como exemplo.com." });
    }
  });

  it("remover tira só o site escolhido", () => {
    expect(removerSite(["instagram.com", "reddit.com", "x.com"], "reddit.com")).toEqual(["instagram.com", "x.com"]);
  });
});

describe("distratores comuns", () => {
  it("importar acrescenta só os que faltam, sem tirar nem reordenar", () => {
    const daPadrao = importarDistratores(SITES_PADRAO);
    expect(daPadrao.mensagem).toBe("13 sites adicionados.");
    expect(daPadrao.lista.slice(0, 4)).toEqual(SITES_PADRAO);
    expect(daPadrao.lista).toHaveLength(17);
    expect(new Set(daPadrao.lista)).toEqual(new Set(DISTRATORES_COMUNS));
    const daVazia = importarDistratores([]);
    expect(daVazia).toEqual({ lista: DISTRATORES_COMUNS, mensagem: "17 sites adicionados." });
    const comMeuSite = importarDistratores(["meusite.com"]);
    expect(comMeuSite.lista[0]).toBe("meusite.com");
    expect(comMeuSite.lista).toHaveLength(18);
    const faltandoUm = importarDistratores(DISTRATORES_COMUNS.filter((d) => d !== "max.com"));
    expect(faltandoUm.mensagem).toBe("1 site adicionado.");
  });

  it("com todos na lista, nada muda e explica", () => {
    const lista = ["meusite.com", ...DISTRATORES_COMUNS];
    expect(importarDistratores(lista)).toEqual({ lista, mensagem: "Todos os distratores comuns já estão na lista." });
  });

  it("são os 17 do plano, sem youtube.com", () => {
    expect(DISTRATORES_COMUNS).toEqual([
      "instagram.com", "facebook.com", "x.com", "twitter.com", "threads.net", "bsky.app", "reddit.com", "tiktok.com", "kwai.com",
      "pinterest.com", "tumblr.com", "9gag.com", "twitch.tv", "netflix.com", "primevideo.com", "disneyplus.com", "max.com",
    ]);
    expect(DISTRATORES_COMUNS).not.toContain("youtube.com");
  });
});

describe("tokens", () => {
  it("tokens.css da extensão está em dia com o tema do app", () => {
    const tema = readFileSync("src/styles/theme.css", "utf8");
    const tipografia = readFileSync("src/styles/typography.css", "utf8");
    const gerado = gerarTokens(tema, tipografia, readFileSync("node_modules/tailwindcss/theme.css", "utf8"));
    expect(gerado).toContain("--color-text-primary:         #1c1c1b;");
    expect(gerado).toContain("@media (prefers-color-scheme: dark)");
    expect(gerado).toMatch(/--color-neutral-500: oklch/);
    expect(readFileSync("extensao/tokens.css", "utf8")).toBe(gerado);
  });
});
