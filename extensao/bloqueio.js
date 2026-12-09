const site = new URLSearchParams(location.search).get("site");
if (site) document.getElementById("site").textContent = site;

document.getElementById("abrir").addEventListener("click", async () => {
  const { endereco } = await chrome.storage.local.get("endereco");
  if (endereco) location.href = endereco;
  else chrome.runtime.openOptionsPage();
});
