# Bloqueio de sites durante o Cronômetro

> Plan from this document. Each slice below carries its own shape - copy it, do not re-derive it.
> Status: confirmed by Guilherme Luan, 2026-12-08

## Situation

- Project: in steady use (instância self-hosted de um Usuário, com Cronômetro Livre e Pomodoro já entregues).
- Decision: open; o veredito "construir, numa versão menor" foi confirmado na conversa, assim como liberar na pausa e liberar quando a extensão não sabe o estado.
- In flight: lê o Cronômetro único por Usuário, que já guarda no servidor se está rodando (`.design/cronometro-pomodoro.md`, ADR-0003). A Meta do pomodoro e o aviso de fim ficam de fora: o bloqueio não depende do modo.
- At stake: barato de reverter. É uma rota de leitura nova e uma extensão que se remove com um clique. Nenhuma tabela muda.

## Problem

Ausência. O Usuário estuda e se distrai no mesmo computador, pelo Helium (navegador baseado no Chromium), abrindo Instagram, Reddit e X durante o Cronômetro. Bloquear esses sites o tempo todo não serve, porque o computador também é de lazer. O substituto é o SelfControl, que bloqueia bem mas precisa ser ligado à mão, com duração fixa e sem saber do Estudo Livre. Na prática ele é esquecido, e a sessão corre sem bloqueio. Não há número medido: é uma instância de um usuário, sem instrumentação, e o que sustenta o problema é o relato de uso.

## Success

- Worked if: depois de uma semana, o SelfControl não é mais ligado para estudar e Instagram, Reddit e X não são abertos com o Cronômetro rodando.
- Going wrong: a extensão é desativada ou o site é aberto em outro navegador.
- Review: depois de uma semana de uso, Guilherme Luan avalia.

## Boundary

In: extensão para o Helium (Chromium) que bloqueia uma lista de sites enquanto o Cronômetro do Usuário está rodando (Livre ou Pomodoro), com uma página de bloqueio e uma página de opções (endereço da instância e lista de sites); rota de leitura do estado do Cronômetro; entradas novas no `CONTEXT.md` (Extensão de bloqueio, Sites bloqueados).

Out:
- Outros navegadores e o celular: a distração relatada é no Helium do computador.
- Bloquear na pausa: pausar é parar de estudar, e bloquear ali empurra o Usuário a parar o Cronômetro só para liberar.
- Bloqueio que não se desfaz (estilo SelfControl): o pedido é contra o esquecimento, não contra a própria vontade; desativar a extensão continua possível.
- Lista de sites no servidor e no backup: é uma preferência de um navegador só.
- Publicar na Chrome Web Store: há um Usuário; a extensão é carregada em modo desenvolvedor.
- Estatística de tentativas de acesso: não ajuda a decidir nada hoje.

Unchanged: `cronometro`, `configuracao`, as ações do Cronômetro (Iniciar, Pausar, Retomar, Parar e registrar, Descartar) e a imagem Docker do app.

## Shape

A extensão não guarda estado de estudo: ela relê periodicamente, numa rota nova do Estudo Livre, se o Cronômetro do Usuário está rodando, e liga ou desliga as regras de bloqueio do Chrome conforme a resposta. Ela se autentica com a própria sessão do Better Auth que o Usuário já tem no Helium, o que pede só a permissão de acesso ao endereço da instância. A porta é essa autenticação, e o spike de 2026-12-08 confirmou que o Helium envia o cookie de sessão nas requisições da extensão, tanto da página da extensão quanto do service worker.

A Chave da extensão (credencial própria, guardada em `configuracao`, com gerar e revogar) só vence se o Helium passar a bloquear o cookie de sessão nas requisições da extensão, o que hoje não acontece.

Perspectiva, não candidata: a página do Estudo Livre avisar a extensão diretamente quando o Cronômetro muda dispensaria autenticação, mas exige a aba aberta e não vê o Cronômetro parado em outro aparelho.

## Key decisions

1. **O Cronômetro no servidor é a única fonte da verdade, e só "rodando" bloqueia.** Pausado, parado, descartado ou inexistente: tudo libera. Livre e Pomodoro bloqueiam igual, e atingir a Meta não muda nada, porque o Cronômetro segue rodando.
2. **Na dúvida, libera.** Sem sessão, servidor fora, fora da tailnet ou endereço não configurado: nenhum site fica bloqueado, e o ícone da extensão mostra o aviso com o motivo. Um servidor fora do ar nunca trava o navegador.
3. **A rota responde 401 sem sessão, nunca redireciona para `/entrar`.** Dois precedentes apontam para o lado errado: o proxy do app redireciona para `/entrar` toda rota sem cookie de sessão, inclusive em `/api`, e a rota de backup usa o redirecionamento da sessão das páginas. A rota fica fora do proxy e valida a sessão ela mesma; copiar qualquer um dos dois faz a extensão receber um redirecionamento em vez de 401.
4. **Atraso de até 30 segundos é aceito.** O estado é relido a cada 30 segundos, ao abrir o navegador e ao salvar as opções. Iniciar ou pausar pode levar até esse tempo para bloquear ou liberar.
5. **A lista de Sites bloqueados vive na extensão, não no servidor.** Ela vem com `instagram.com`, `reddit.com`, `x.com` e `twitter.com`, cada um com seus subdomínios, e é editada nas opções. Não vai no backup.
6. **A extensão mora neste repositório, sem etapa de build, fora da imagem Docker.** Ela é instalada carregando a pasta no Helium em modo desenvolvedor.

## Work

| Slice | Delivers | Status |
|---|---|---|
| [`GET /api/cronometro`](#get-apicronometro) | Rota que diz se o Cronômetro do Usuário da sessão está rodando | clear |
| [Extensão de bloqueio](#extensão-de-bloqueio) | Extensão do Helium com bloqueio, página de bloqueio, opções e aviso no ícone | open — 1 default taken |

Order: `GET /api/cronometro` → Extensão de bloqueio.

Already handled by existing code: Iniciar, Pausar, Retomar, Parar e Descartar em qualquer aparelho → o próprio Cronômetro no servidor, que a rota apenas lê.

Derivable from the repository, left to the plan: textos em pt-BR com o vocabulário do `CONTEXT.md`; cabeçalho sem cache, como a rota de backup.

### `GET /api/cronometro`

**Delivers** a leitura do estado do Cronômetro para a extensão. **Status: clear.** Key decisions 1 e 3; contém a porta da autenticação.

| State | What should happen | Caller sees |
|---|---|---|
| Cronômetro rodando (Livre ou Pomodoro, antes ou depois da Meta) | Nada é gravado | `200` `{ "rodando": true }` |
| Cronômetro pausado | Nada é gravado | `200` `{ "rodando": false }` |
| Sem Cronômetro | Nada é gravado | `200` `{ "rodando": false }` |
| Sem sessão | Nada é lido | `401`, sem redirecionamento |

`GET /api/cronometro` (sem corpo) → `200` `{ "rodando": boolean }`

Alternatives considered: devolver também a Matéria e o tempo, para a página de bloqueio. Isso vence se a página de bloqueio passar a mostrar o que está sendo estudado; hoje ela não mostra.

Spike, concluído em 2026-12-08: no Helium do Usuário, uma extensão mínima com permissão de acesso ao endereço da tailnet (http) chamou a rota da página da extensão e do service worker, e as duas chamadas levaram o cookie de sessão do Better Auth (`200` `{ "rodando": false }`). A extensão usa a sessão existente; não há Chave da extensão.

### Extensão de bloqueio

**Delivers** a extensão do Helium que espelha o Cronômetro em regras de bloqueio. **Status: open.** Key decisions 1, 2, 4, 5 e 6.

| State | What should happen | Caller sees |
|---|---|---|
| Recém-instalada, sem endereço da instância | Nada é bloqueado; abre as opções | Opções pedindo o endereço; ícone com aviso "Configure o endereço do Estudo Livre" |
| Endereço salvo | Pede permissão de acesso a esse endereço e lê o estado na hora | Diálogo de permissão do navegador |
| Cronômetro passa a rodar | Em até 30 s, os Sites bloqueados e seus subdomínios passam a bloquear | — |
| Abre um Site bloqueado com o Cronômetro rodando | A navegação vai para a página de bloqueio | "Bloqueado enquanto o Cronômetro roda", com o site tentado e um link para o Estudo Livre |
| Aba de Site bloqueado já aberta quando o bloqueio começa | Vai para a página de bloqueio | Página de bloqueio |
| Pausa, Parar e registrar ou Descartar | Em até 30 s, tudo libera | — |
| Sem sessão no Estudo Livre (`401`) | Libera tudo | Ícone com aviso "Entre no Estudo Livre" |
| Servidor fora ou fora da tailnet | Libera tudo | Ícone com aviso "Estudo Livre fora do ar" |
| Navegador aberto com o Cronômetro já rodando | Lê o estado ao abrir e bloqueia | — |
| Edita a lista de Sites bloqueados | Vale na hora, se estiver bloqueando | Opções com uma linha por site, cada uma com "Remover", e um campo com "Adicionar" (Figma, frame 3) |

Alternatives considered: ler o estado só quando o Usuário abre um Site bloqueado, em vez de a cada 30 s. Isso vence se a releitura periódica pesar no servidor, o que não acontece com um Usuário.

Open, default taken:
1. Abas já abertas num Site bloqueado vão para a página de bloqueio quando o bloqueio começa? Padrão adotado: vão. Sem isso, um Instagram aberto antes de Iniciar continua funcionando a sessão toda.

## Sources

- `.design/cronometro-pomodoro.md`: Cronômetro único por Usuário, Livre e Pomodoro, Meta que não muda nada no servidor.
- `docs/adr/0003-self-hosted-sem-servicos-externos.md`: sem serviços externos; Better Auth com e-mail e senha.
- `CONTEXT.md`: Cronômetro, Pomodoro, Meta do pomodoro, Configurações.
- Chrome Extensions, "Storage and cookies": https://developer.chrome.com/docs/extensions/develop/concepts/storage-and-cookies (requisição da extensão com permissão de host conta como do mesmo site, exceto com cookies de terceiros bloqueados).
- Chrome Extensions, `declarativeNetRequest`: https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest (regras dinâmicas e redirecionamento para página da extensão).
