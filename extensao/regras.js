// Regras da Extensão de bloqueio, sem nenhuma API do navegador: os testes do app (tests/extensao.test.ts) as importam.

export const SITES_PADRAO = ["instagram.com", "reddit.com", "x.com", "twitter.com"];

// Sem youtube.com: muita aula de concurso está lá.
export const DISTRATORES_COMUNS = [
  "instagram.com", "facebook.com", "x.com", "twitter.com", "threads.net", "bsky.app", "reddit.com", "tiktok.com", "kwai.com",
  "pinterest.com", "tumblr.com", "9gag.com", "twitch.tv", "netflix.com", "primevideo.com", "disneyplus.com", "max.com",
];

const AVISOS = {
  "sem-endereco": "Configure o endereço do Estudo Livre",
  "sem-sessao": "Entre no Estudo Livre",
  "fora-do-ar": "Estudo Livre fora do ar",
};

const LIBERADO_ATE = "Os sites ficam liberados até o Estudo Livre responder.";
const STATUS = {
  bloqueando: { cor: "lime", chip: "Bloqueando", texto: "Cronômetro rodando: os sites abaixo estão bloqueados." },
  liberado: { cor: "neutral", chip: "Liberado", texto: "Cronômetro parado ou pausado: os sites estão liberados." },
  "sem-sessao": { cor: "rose", chip: AVISOS["sem-sessao"], texto: "Sem sessão no Estudo Livre: os sites ficam liberados até você entrar." },
  "sem-endereco": { cor: "rose", chip: AVISOS["sem-endereco"], texto: LIBERADO_ATE },
  "fora-do-ar": { cor: "rose", chip: AVISOS["fora-do-ar"], texto: LIBERADO_ATE },
};

export const ERRO_ENDERECO = "Informe o endereço completo, como http://100.87.56.61:3100.";
export const ERRO_PERMISSAO = "Sem a permissão, a extensão não consegue ler o Cronômetro.";
export const ERRO_SITE = "Informe um site, como exemplo.com.";
export const ERRO_REPETIDO = "Esse site já está na lista.";

/**
 * O que a leitura de `GET /api/cronometro` significa. Na dúvida, libera (Landing door 3).
 * @param {{ semEndereco: true } | { erroDeRede: true } | { status: number, corpo: unknown }} leitura
 */
export function interpretarLeitura(leitura) {
  const estado = (() => {
    if ("semEndereco" in leitura) return "sem-endereco";
    if ("erroDeRede" in leitura) return "fora-do-ar";
    if (leitura.status === 401) return "sem-sessao";
    const corpo = /** @type {{ rodando?: unknown } | null} */ (leitura.corpo);
    if (leitura.status === 200 && corpo && typeof corpo === "object" && typeof corpo.rodando === "boolean")
      return corpo.rodando ? "bloqueando" : "liberado";
    return "fora-do-ar";
  })();
  return { estado, bloquear: estado === "bloqueando", aviso: AVISOS[estado] ?? null };
}

/** @param {string} estado */
export const statusDasOpcoes = (estado) => STATUS[estado] ?? STATUS["fora-do-ar"];

/**
 * Uma regra por site; `requestDomains` já casa os subdomínios. O redirecionamento leva o host tentado
 * (`\1`, ex. old.reddit.com) para a página de bloqueio, que fica em `pagina` (a URL da extensão). O filtro casa a URL
 * inteira: o navegador troca só o trecho casado, e o resto da URL iria colado no host.
 */
export function regrasDeBloqueio(lista, bloquear, pagina) {
  if (!bloquear) return [];
  return lista.map((dominio, i) => ({
    id: i + 1,
    priority: 1,
    action: { type: "redirect", redirect: { regexSubstitution: `${pagina}?site=\\1` } },
    condition: { regexFilter: "^https?://([^/:?#]+).*$", requestDomains: [dominio], resourceTypes: ["main_frame"] },
  }));
}

/** A página de bloqueio para uma aba já aberta: leva o host dela, como o redirecionamento. */
export const paginaDeBloqueioDa = (url, pagina) => `${pagina}?site=${new URL(url).hostname}`;

/** O Site bloqueado que casa com a URL (o próprio domínio ou um subdomínio), ou null. */
export function siteDaUrl(url, lista) {
  let host;
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    host = u.hostname;
  } catch {
    return null;
  }
  return lista.find((d) => host === d || host.endsWith(`.${d}`)) ?? null;
}

export const urlBloqueada = (url, lista) => siteDaUrl(url, lista) !== null;

/** @param {{ id?: number, url?: string }[]} abas */
export const abasParaBloquear = (abas, lista) => abas.filter((a) => a.url && urlBloqueada(a.url, lista)).map((a) => a.id);

const DOMINIO = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/;

/** O domínio de um site digitado: minúsculas, sem protocolo, `www.`, caminho ou porta; null se não for um domínio. */
export function normalizarSite(texto) {
  const dominio = texto.trim().toLowerCase().replace(/^[a-z][a-z0-9+.-]*:\/\//, "").split(/[/?#]/)[0].replace(/:\d+$/, "").replace(/^www\./, "");
  return DOMINIO.test(dominio) ? dominio : null;
}

export function adicionarSite(lista, texto) {
  const dominio = normalizarSite(texto);
  if (!dominio) return { erro: ERRO_SITE };
  if (lista.includes(dominio)) return { erro: ERRO_REPETIDO };
  return { lista: [...lista, dominio] };
}

export const removerSite = (lista, dominio) => lista.filter((d) => d !== dominio);

export function importarDistratores(lista) {
  const faltam = DISTRATORES_COMUNS.filter((d) => !lista.includes(d));
  if (faltam.length === 0) return { lista, mensagem: "Todos os distratores comuns já estão na lista." };
  return { lista: [...lista, ...faltam], mensagem: faltam.length === 1 ? "1 site adicionado." : `${faltam.length} sites adicionados.` };
}

/** A origem (`http(s)://host[:porta]`) do endereço digitado, ou null. */
export function origemDoEndereco(texto) {
  try {
    const url = new URL(texto.trim());
    return url.protocol === "http:" || url.protocol === "https:" ? url.origin : null;
  } catch {
    return null;
  }
}

/**
 * Valida, pede a permissão de acesso, salva e lê o estado na hora.
 * @param {string} texto
 * @param {{ pedirPermissao: (padrao: string) => Promise<boolean>, salvar: (origem: string) => Promise<void>, ler: () => Promise<void> }} acoes
 */
export async function salvarEndereco(texto, { pedirPermissao, salvar, ler }) {
  const origem = origemDoEndereco(texto);
  if (!origem) return { erro: ERRO_ENDERECO };
  if (!(await pedirPermissao(`${origem}/*`))) return { erro: ERRO_PERMISSAO };
  await salvar(origem);
  await ler();
  return { origem };
}
