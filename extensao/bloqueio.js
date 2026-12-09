const site = new URLSearchParams(location.search).get("site");
if (site) document.getElementById("site").textContent = site;

document.getElementById("abrir").addEventListener("click", async () => {
  const { endereco } = await chrome.storage.local.get("endereco");
  if (endereco) location.href = endereco;
  else chrome.runtime.openOptionsPage();
});

// O Cronômetro pausou ou parou: volta para o site sozinha, sem esperar o alarme de 30 s.
// shortcut: volta para a página inicial do site, não para a URL tentada; levar a URL inteira no redirecionamento se fizer falta.
const voltar = (estado) => {
  if (site && estado && estado !== "bloqueando") location.replace(`https://${site}/`);
};
chrome.storage.session.get("estado").then(({ estado }) => voltar(estado));
chrome.storage.onChanged.addListener((mudancas, area) => {
  if (area === "session" && mudancas.estado) voltar(mudancas.estado.newValue);
});
setInterval(() => chrome.runtime.sendMessage("ler-estado"), 5000);
