# Bloqueio de sites durante o Cronômetro

**Approved**: 2026-12-08 - user: "Aprovado, pode comecar a /tlc-implement"

> Build this with **tlc-implement**. Every criterion becomes a check with a proof; nothing under
> the open questions is settled while building.

## Problem

O Usuário estuda e se distrai no mesmo computador, no Helium (navegador baseado no Chromium), abrindo Instagram, Reddit e X com o Cronômetro rodando. O computador também é de lazer, então bloquear esses sites o tempo todo não é opção. O substituto atual é o SelfControl, que bloqueia bem mas precisa ser ligado à mão, com duração fixa, e não sabe do Estudo Livre: na prática ele é esquecido e a sessão corre sem bloqueio. Não há número medido (instância de um usuário, sem instrumentação); a evidência é o relato do Usuário.

Quando isto sair, iniciar o Cronômetro (Livre ou Pomodoro) no Estudo Livre bloqueia, em até 30 s e sem nenhum passo extra, os Sites bloqueados no Helium; pausar, parar ou descartar libera.

## Shape

Reusa o Cronômetro único por Usuário e sua leitura (`obterCronometro`), a sessão do Better Auth que o Usuário já tem no Helium e os tokens e componentes do BoardUI, copiados em CSS simples. As regras que mudam o que o Usuário vê (o estado da rota vira bloquear ou liberar e qual aviso mostrar; como um site digitado vira domínio; duplicados; quais URLs batem com a lista) ficam num módulo puro da extensão que o `vitest` de `tests/` importa, e a resposta da rota fica num caso de uso testado como os demais.

1. alarme de 30 s, abertura do navegador ou opções salvas -> `ServiceWorker` da extensão (new) - pede o estado ao Estudo Livre no endereço salvo, com o cookie de sessão
2. `GET /api/cronometro` -> `proxy` (exists) - deixa a rota passar sem redirecionar ao login (door 2)
3. rota `GET /api/cronometro` (door 1) -> sessão do Better Auth (exists) -> `obterCronometro` (exists) - responde `{ "rodando": boolean }` ou `401`
4. `ServiceWorker` -> `RegrasDeBloqueio` (new, módulo puro) - transforma resposta + Sites bloqueados em "bloquear ou liberar" e no aviso do ícone
5. `ServiceWorker` - liga ou desliga as regras de bloqueio do navegador e leva as abas já abertas num Site bloqueado à `PaginaDeBloqueio` (new); atualiza o aviso no ícone
6. out: navegar para um Site bloqueado com o Cronômetro rodando abre a `PaginaDeBloqueio`; as opções da extensão leem o mesmo estado para o status

```mermaid
sequenceDiagram
    participant W as ServiceWorker (extensão)
    participant P as proxy
    participant R as GET /api/cronometro
    participant C as obterCronometro
    participant G as RegrasDeBloqueio
    participant B as Navegador
    W->>P: 1. GET /api/cronometro (cookie de sessão)
    P->>R: 2. passa sem redirecionar
    R->>C: 3. sessão válida → lê o Cronômetro
    C-->>R: rodando ou não
    R-->>W: 3. 200 { rodando } ou 401
    W->>G: 4. resposta + Sites bloqueados
    G-->>W: bloquear? aviso?
    W->>B: 5. regras de bloqueio + abas abertas → PaginaDeBloqueio
    B-->>B: 6. navegação a Site bloqueado → PaginaDeBloqueio
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | Novos termos no `CONTEXT.md`: Extensão de bloqueio, Sites bloqueados e Distratores comuns. Nenhum termo existente muda de sentido. |
| stored data | nothing to migrate - o servidor só lê `cronometro`; endereço e Sites bloqueados ficam no armazenamento local da extensão |
| readers | `proxy` deixa de redirecionar `/api/cronometro`; nenhuma tela do app muda |

```mermaid
erDiagram
    user ||--o| cronometro : "tem no máximo um"
    materia ||--o{ cronometro : "é estudada por"
```

New: nothing - read only.

```mermaid
stateDiagram-v2
    [*] --> SemEndereco : instalada
    SemEndereco --> Liberado : endereço salvo, 200 rodando=false
    SemEndereco --> Bloqueando : endereço salvo, 200 rodando=true
    Liberado --> Bloqueando : leitura 200 rodando=true
    Bloqueando --> Liberado : leitura 200 rodando=false (pausa, parar, descartar)
    Liberado --> SemSessao : leitura 401
    Bloqueando --> SemSessao : leitura 401
    Liberado --> ForaDoAr : erro de rede ou resposta não 200/401
    Bloqueando --> ForaDoAr : erro de rede ou resposta não 200/401
    SemSessao --> Liberado : leitura 200 rodando=false
    SemSessao --> Bloqueando : leitura 200 rodando=true
    ForaDoAr --> Liberado : leitura 200 rodando=false
    ForaDoAr --> Bloqueando : leitura 200 rodando=true
```

SemEndereco, SemSessao e ForaDoAr liberam tudo, como Liberado (door 3).

## Surface

| Route | In | Out | Status | Who |
| --- | --- | --- | --- | --- |
| `GET /api/cronometro` | cookie de sessão do Better Auth | `{ "rodando": boolean }`; no 401, `{ "erro": "Sem sessão" }` | `200`, `401` | Usuário com sessão; sem sessão ou sessão inválida recebe `401`, nunca redirecionamento |

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 1. Contrato da rota consumido pela extensão | `GET /api/cronometro` → `200 {"rodando": true\|false}` com `Cache-Control: no-store`; `rodando` é `true` só com o Cronômetro existente e não pausado | Devolver o `CronometroAtivo` inteiro: acopla a extensão ao formato interno do Cronômetro sem que ela use nada além de "rodando" |
| 2. Rota de `/api` consumida fora do app responde `401` sem sessão e fica fora do `proxy` | o matcher do `proxy` exclui `api/cronometro`; a rota valida a sessão ela mesma e responde `401 {"erro": "Sem sessão"}` | `proxy` responder 401 para todo `/api/*`: muda o download do backup, que hoje leva ao login |
| 3. Na dúvida, libera | sem endereço, `401`, erro de rede ou qualquer status que não seja `200`/`401`: nenhuma regra de bloqueio ativa | Bloquear na falha: um servidor fora do ar trava o navegador sem prazo |
| 4. Extensão no repositório, sem build, fora da imagem Docker | pasta própria na raiz com manifesto MV3; carregada no Helium em modo desenvolvedor; não entra no `Dockerfile` | Publicar na Chrome Web Store: há um Usuário, e a revisão da loja atrasa cada mudança |

- Nothing else in this change is hard to reverse

## Criteria

### S1: A rota diz se o Cronômetro está rodando (P1)

A extensão consegue perguntar ao Estudo Livre, com a sessão do Usuário, se deve bloquear.

**Acceptance Criteria**

1. WHEN o Usuário com sessão chama `GET /api/cronometro` com o Cronômetro rodando THEN o sistema SHALL responder `200` `{"rodando": true}`
   - Livre rodando → `true`; Pomodoro de 50 min com 52 min estudados (passou da Meta) → `true`
2. WHEN o Usuário com sessão chama `GET /api/cronometro` com o Cronômetro pausado THEN o sistema SHALL responder `200` `{"rodando": false}`
3. WHEN o Usuário com sessão chama `GET /api/cronometro` sem Cronômetro THEN o sistema SHALL responder `200` `{"rodando": false}`
4. IF a requisição a `GET /api/cronometro` chega sem cookie de sessão THEN o sistema SHALL responder `401` `{"erro": "Sem sessão"}`, sem cabeçalho `Location`
   - sem cookie → 401; cookie com token inválido → 401; cookie válido → 200
5. WHEN dois Usuários têm Cronômetros diferentes THEN `GET /api/cronometro` SHALL responder pelo Cronômetro do Usuário da sessão
   - Usuário A rodando e Usuário B pausado → A recebe `true`, B recebe `false`
6. The `GET /api/cronometro` SHALL responder com `Cache-Control: no-store`

### S2: Os Sites bloqueados bloqueiam enquanto o Cronômetro roda (P1)

Com o Cronômetro rodando, abrir um Site bloqueado no Helium leva à página de bloqueio; fora disso, nada é bloqueado.

**Acceptance Criteria**

7. WHEN a leitura do estado responde `200 {"rodando": true}` THEN a extensão SHALL bloquear os Sites bloqueados e seus subdomínios
   - `instagram.com` na lista → www.instagram.com/reels bloqueado; instagram.com (raiz) bloqueado; notinstagram.com não bloqueado; example.com/instagram.com não bloqueado
8. WHEN o Usuário abre um Site bloqueado com o bloqueio ativo THEN a extensão SHALL mostrar a página de bloqueio em `.specs/features/bloqueio-de-sites/captures/1-pagina-de-bloqueio.png`, com o domínio tentado no lugar de `instagram.com` no texto "instagram.com volta a abrir quando você pausar, parar ou descartar o Cronômetro."
9. WHILE o sistema operacional está no tema escuro the extensão SHALL mostrar a página de bloqueio como em `.specs/features/bloqueio-de-sites/captures/2-pagina-de-bloqueio-dark.png`
10. WHEN o Usuário usa "Abrir o Estudo Livre" na página de bloqueio THEN a extensão SHALL abrir o endereço do Estudo Livre salvo nas opções na mesma aba
11. WHEN o bloqueio passa a ativo THEN a extensão SHALL levar à página de bloqueio toda aba já aberta num Site bloqueado
12. WHEN a leitura do estado responde `200 {"rodando": false}` THEN a extensão SHALL remover todas as regras de bloqueio
    - pausa, Parar e registrar, Descartar → nenhum Site bloqueado bloqueia
13. The extensão SHALL ler o estado a cada 30 s, ao abrir o navegador e ao salvar o endereço nas opções
14. IF o endereço não está salvo, a leitura responde `401`, falha na rede ou responde um status que não é `200` nem `401` THEN a extensão SHALL deixar todos os sites liberados
    - `401` → liberado; `500` → liberado; servidor desligado → liberado; `200 {"rodando": true}` → bloqueado
15. IF a extensão não consegue ler o estado THEN o ícone da extensão SHALL mostrar o aviso `!` com o título do motivo
    - sem endereço → "Configure o endereço do Estudo Livre"; `401` → "Entre no Estudo Livre"; rede ou outro status → "Estudo Livre fora do ar"; leitura `200` → sem aviso
16. WHEN o Usuário clica no ícone da extensão THEN a extensão SHALL abrir as opções

### S3: As opções configuram o endereço e os Sites bloqueados (P1)

O Usuário aponta a extensão para a instância e escolhe o que bloquear.

**Acceptance Criteria**

17. WHEN a extensão é instalada THEN ela SHALL abrir as opções, com os Sites bloqueados `instagram.com`, `reddit.com`, `x.com` e `twitter.com`, e sem endereço salvo
18. WHEN o Usuário abre as opções com o bloqueio ativo THEN a extensão SHALL mostrar as opções em `.specs/features/bloqueio-de-sites/captures/3-opcoes-bloqueando.png`, com o Chip "Bloqueando" e o texto "Cronômetro rodando: os sites abaixo estão bloqueados."
19. WHEN o Usuário abre as opções sem sessão no Estudo Livre THEN a extensão SHALL mostrar as opções em `.specs/features/bloqueio-de-sites/captures/4-opcoes-sem-sessao.png`, com o Chip "Entre no Estudo Livre" e o texto "Sem sessão no Estudo Livre: os sites ficam liberados até você entrar."
20. WHEN o Usuário abre as opções com o estado lido e o Cronômetro sem rodar THEN as opções SHALL mostrar o Chip neutro "Liberado" e o texto "Cronômetro parado ou pausado: os sites estão liberados."
21. WHEN o Usuário abre as opções sem endereço salvo ou com o servidor fora THEN as opções SHALL mostrar o Chip rosa com o mesmo motivo do aviso do ícone ("Configure o endereço do Estudo Livre" ou "Estudo Livre fora do ar") e o texto "Os sites ficam liberados até o Estudo Livre responder."
22. WHEN o Usuário digita um endereço e usa "Salvar endereço" THEN a extensão SHALL pedir ao navegador permissão de acesso a esse endereço, salvar o endereço e ler o estado na hora
23. IF o endereço digitado não é uma URL `http` ou `https` válida THEN as opções SHALL recusar com "Informe o endereço completo, como http://100.87.56.61:3100." e não salvar
24. IF o Usuário nega a permissão de acesso ao endereço THEN as opções SHALL não salvar e mostrar "Sem a permissão, a extensão não consegue ler o Cronômetro."
25. WHEN o Usuário digita um site e usa "Adicionar" THEN a extensão SHALL guardar só o domínio, em minúsculas, sem `www.`, protocolo, caminho ou porta, e aplicá-lo na hora se o bloqueio estiver ativo
    - https:// www.YouTube.com/watch?v=1 (com protocolo) → `youtube.com`; `news.ycombinator.com` → `news.ycombinator.com`; `tiktok.com/` → `tiktok.com`
26. IF o site digitado já está na lista ou não é um domínio válido THEN as opções SHALL não adicionar e mostrar "Esse site já está na lista." ou "Informe um site, como exemplo.com."
    - `Instagram.com` com `instagram.com` na lista → "Esse site já está na lista."; `exemplo` → "Informe um site, como exemplo.com."; vazio → "Informe um site, como exemplo.com."
27. WHEN o Usuário usa "Remover" num site THEN a extensão SHALL tirá-lo da lista e desbloqueá-lo na hora
28. WHEN o Usuário remove todos os sites THEN as opções SHALL mostrar "Nenhum site bloqueado." no lugar da lista

29. WHEN o Usuário usa "Importar distratores comuns" THEN a extensão SHALL acrescentar à lista os Distratores comuns que ainda não estão nela, sem remover nem reordenar os que já estão, e aplicá-los na hora se o bloqueio estiver ativo
    - Distratores comuns: `instagram.com`, `facebook.com`, `x.com`, `twitter.com`, `threads.net`, `bsky.app`, `reddit.com`, `tiktok.com`, `kwai.com`, `pinterest.com`, `tumblr.com`, `9gag.com`, `twitch.tv`, `netflix.com`, `primevideo.com`, `disneyplus.com`, `max.com`
    - lista padrão (4 sites) → acrescenta 13 e mostra "13 sites adicionados."; lista vazia → acrescenta 17; `meusite.com` na lista → continua nela
30. IF todos os Distratores comuns já estão na lista THEN as opções SHALL não mudar a lista e mostrar "Todos os distratores comuns já estão na lista."
31. The lista de Distratores comuns SHALL não conter `youtube.com`

## Out of scope

| Excluded | Why |
| --- | --- |
| Outros navegadores e o celular | a distração relatada é no Helium do computador |
| Bloquear na pausa | pausar é parar de estudar; bloquear empurra o Usuário a parar o Cronômetro só para liberar |
| Bloqueio que não se desfaz | o pedido é contra o esquecimento; desativar a extensão continua possível |
| Lista de Sites bloqueados no servidor ou no backup | é uma preferência de um navegador só |
| Publicar na Chrome Web Store | um Usuário; carregada em modo desenvolvedor (door 4) |
| Estatística de tentativas de acesso | não decide nada hoje |
| Outras listas para importar (Notícias e afins) | o pedido é uma lista de distratores comuns; outra lista se acrescenta depois |
| Aviso imediato da página do Estudo Livre ao clicar em Iniciar | o atraso de até 30 s foi aceito pelo Usuário |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Abas já abertas num Site bloqueado quando o bloqueio começa | vão para a página de bloqueio | pergunta "o que acontece com essa aba?" - opção "Vai para o bloqueio (Recommended)" | y |
| Na pausa | libera | pergunta 5 do discover - user: "Sim, vamos liberar" | y |
| Quando a extensão não sabe o estado | libera e avisa no ícone | pergunta 6 do discover - user: "Liberar mesmo" | y |
| Atraso entre o Cronômetro mudar e o bloqueio acompanhar | até 30 s | user: "30 segundos tá ok" | y |
| Visual da página de bloqueio e das opções | frames desenhados no Figma antes de implementar, em CSS simples com os valores dos tokens do BoardUI (sem Tailwind, sem build); tema claro = Claro suave (AD-002), escuro pelo tema do sistema | pergunta "Como elas ficam visualmente?" - opção "Desenhar no Figma antes" | y |
| Conteúdo da lista Distratores comuns | a do critério 29, sem `youtube.com` | pergunta "Quais sites entram na lista?" - opção "Sem YouTube (Recommended)": muita aula de concurso está no YouTube | y |
| Listas que o importar oferece | só Distratores comuns, num botão ao lado de "Sites bloqueados" | pergunta "o importar oferece outras listas?" - opção "Só Distratores comuns (Recommended)" | y |
| Lista padrão | `instagram.com`, `reddit.com`, `x.com`, `twitter.com` | os sites que o Usuário citou; `twitter.com` porque o X ainda redireciona por ele | y |
| Edição da lista | linhas com "Remover" e um campo com "Adicionar", em vez de uma caixa de texto com um domínio por linha | os frames desenham assim; o design doc dizia "um domínio por linha" e é corrigido no mesmo PR | y |
| Permissão de acesso aos Sites bloqueados | a extensão declara acesso a todos os sites para poder redirecionar qualquer domínio adicionado | pedir permissão a cada site adicionado traz um diálogo por site para um único Usuário | y |

**Open questions:** none - all resolved or logged above.

## Differences from the source

None - the product matches the source

## Sources

- `.design/bloqueio-de-sites.md` - binding - veredito, Key decisions, spike da sessão no Helium (2026-12-08)
- Figma "Estudo Livre — BoardUI", seção "Extensão de bloqueio (validação)", página Telas, 2026-12-08: https://www.figma.com/design/ig7Pq2uPxPWjeWuCKmTuBW?node-id=37-2695 - binding
- ![Página de bloqueio](captures/1-pagina-de-bloqueio.png) - binding - página de bloqueio, Claro suave
- ![Página de bloqueio dark](captures/2-pagina-de-bloqueio-dark.png) - binding - página de bloqueio, tema escuro
- ![Opções bloqueando](captures/3-opcoes-bloqueando.png) - binding - opções com o bloqueio ativo e o botão "Importar distratores comuns"
- ![Opções sem sessão](captures/4-opcoes-sem-sessao.png) - binding - opções sem sessão
- Print do SelfControl (menu Importar → Common Distracting Sites) - non-binding - user: "Só a funcionalidade" - informa a funcionalidade de importar, não o layout
- `.specs/STATE.md` AD-002 - tema claro é o Claro suave
- `docs/adr/0003-self-hosted-sem-servicos-externos.md` - sem serviços externos
