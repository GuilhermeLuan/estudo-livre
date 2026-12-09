# Extensão de bloqueio

Bloqueia os Sites bloqueados enquanto o Cronômetro do Estudo Livre está rodando (Livre ou Pomodoro). Pausado, parado, sem sessão ou com o servidor fora do ar, libera tudo.

## Instalar (Helium, Chrome ou outro navegador Chromium)

1. Abra `chrome://extensions` (no Helium, `helium://extensions`) e ligue o **Modo do desenvolvedor**.
2. Clique em **Carregar sem compactação** e escolha esta pasta `extensao/`.
3. As opções abrem sozinhas: informe o endereço do Estudo Livre (por exemplo `http://100.87.56.61:3100`) e use **Salvar endereço**.
4. Entre no Estudo Livre nesse mesmo navegador: a extensão usa a sua sessão.

O estado é lido a cada 30 s, ao abrir o navegador, ao salvar o endereço e sempre que uma aba abre um Site bloqueado. Clique no ícone da extensão para abrir as opções.

Ao mudar o tema do app, rode `node scripts/tokens-da-extensao.mjs` na raiz do repositório.
