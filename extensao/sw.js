// Espelha o Cronômetro do Estudo Livre em regras de bloqueio do navegador.
import { abasParaBloquear, interpretarLeitura, regrasDeBloqueio, siteDaUrl, SITES_PADRAO } from "./regras.js";

const PAGINA_DE_BLOQUEIO = "bloqueio.html";

async function lerEstado() {
  const { endereco } = await chrome.storage.local.get("endereco");
  if (!endereco) return interpretarLeitura({ semEndereco: true });
  try {
    const resposta = await fetch(`${endereco}/api/cronometro`, { credentials: "include", redirect: "manual", cache: "no-store" });
    const corpo = await resposta.json().catch(() => null);
    return interpretarLeitura({ status: resposta.status, corpo });
  } catch {
    return interpretarLeitura({ erroDeRede: true });
  }
}

async function aplicar(leitura) {
  const { sites = [] } = await chrome.storage.local.get("sites");
  const atuais = await chrome.declarativeNetRequest.getDynamicRules();
  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: atuais.map((r) => r.id),
    addRules: regrasDeBloqueio(sites, leitura.bloquear),
  });
  if (leitura.bloquear) {
    const abas = await chrome.tabs.query({});
    for (const id of abasParaBloquear(abas, sites)) {
      const site = siteDaUrl(abas.find((a) => a.id === id).url, sites);
      await chrome.tabs.update(id, { url: chrome.runtime.getURL(`${PAGINA_DE_BLOQUEIO}?site=${site}`) });
    }
  }
  await chrome.action.setBadgeText({ text: leitura.aviso ? "!" : "" });
  await chrome.action.setTitle({ title: leitura.aviso ?? "Estudo Livre — Bloqueio" });
  await chrome.storage.session.set({ estado: leitura.estado });
}

const atualizar = async () => aplicar(await lerEstado());

chrome.runtime.onInstalled.addListener(async ({ reason }) => {
  if (reason === "install") {
    await chrome.storage.local.set({ sites: SITES_PADRAO });
    await chrome.runtime.openOptionsPage();
  }
  await atualizar();
});
chrome.runtime.onStartup.addListener(atualizar);
chrome.alarms.create("ler-estado", { periodInMinutes: 0.5 });
chrome.alarms.onAlarm.addListener((alarme) => alarme.name === "ler-estado" && atualizar());
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());
chrome.storage.onChanged.addListener((mudancas, area) => {
  if (area === "local" && ("sites" in mudancas || "endereco" in mudancas)) atualizar();
});
chrome.runtime.onMessage.addListener((mensagem, _remetente, responder) => {
  if (mensagem === "ler-estado") atualizar().then(() => responder(true));
  return true;
});
