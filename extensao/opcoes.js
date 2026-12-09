import { adicionarSite, importarDistratores, removerSite, salvarEndereco, statusDasOpcoes } from "./regras.js";

const $ = (id) => document.getElementById(id);

async function mostrarStatus() {
  const { estado = "sem-endereco" } = await chrome.storage.session.get("estado");
  const { cor, chip, texto } = statusDasOpcoes(estado);
  $("chip").className = `chip ${cor}`;
  $("chip").textContent = chip;
  $("status-texto").textContent = texto;
}

async function mostrarSites() {
  const { sites = [] } = await chrome.storage.local.get("sites");
  $("lista").replaceChildren(...sites.map((dominio) => {
    const linha = $("linha").content.firstElementChild.cloneNode(true);
    linha.querySelector("span").textContent = dominio;
    const remover = linha.querySelector("button");
    remover.setAttribute("aria-label", `Remover ${dominio}`);
    remover.addEventListener("click", async () => {
      await chrome.storage.local.set({ sites: removerSite(sites, dominio) });
      $("aviso-sites").textContent = "";
    });
    return linha;
  }));
  $("vazia").hidden = sites.length > 0;
}

$("form-endereco").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const resultado = await salvarEndereco($("endereco").value, {
    pedirPermissao: (padrao) => chrome.permissions.request({ origins: [padrao] }),
    salvar: (endereco) => chrome.storage.local.set({ endereco }),
    ler: () => chrome.runtime.sendMessage("ler-estado"),
  });
  $("erro-endereco").textContent = resultado.erro ?? "";
  if (resultado.origem) $("endereco").value = resultado.origem;
});

$("form-site").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const { sites = [] } = await chrome.storage.local.get("sites");
  const resultado = adicionarSite(sites, $("site").value);
  $("erro-site").textContent = resultado.erro ?? "";
  if (resultado.lista) {
    await chrome.storage.local.set({ sites: resultado.lista });
    $("site").value = "";
    $("aviso-sites").textContent = "";
  }
});

$("importar").addEventListener("click", async () => {
  const { sites = [] } = await chrome.storage.local.get("sites");
  const { lista, mensagem } = importarDistratores(sites);
  if (lista !== sites) await chrome.storage.local.set({ sites: lista });
  $("aviso-sites").textContent = mensagem;
});

chrome.storage.onChanged.addListener((mudancas, area) => {
  if (area === "session" && "estado" in mudancas) mostrarStatus();
  if (area === "local" && "sites" in mudancas) mostrarSites();
});

const { endereco = "" } = await chrome.storage.local.get("endereco");
$("endereco").value = endereco;
mostrarStatus();
mostrarSites();
chrome.runtime.sendMessage("ler-estado");
