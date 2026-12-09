# Bloqueio de sites checks

Build: `npm run typecheck`; `npm run build`
Run unit: `npx vitest run tests/api-cronometro.test.ts tests/proxy.test.ts tests/extensao.test.ts --reporter=verbose`
Plan: `.specs/features/bloqueio-de-sites/plan.md`

33 checks in 3 slices · 4 one-way doors · 0 open, of which 0 block

## Checks

### S1 - A rota diz se o Cronômetro está rodando

**C1** - Com o Cronômetro rodando, Livre ou Pomodoro depois da Meta, `GET /api/cronometro` responde `200 {"rodando": true}` (AC 1)
Proof: run unit | ✓ tests/api-cronometro.test.ts > GET /api/cronometro > Cronômetro rodando, Livre ou Pomodoro além da Meta, responde 200 rodando true

**C2** - Com o Cronômetro pausado, responde `200 {"rodando": false}` (AC 2)
Proof: run unit | ✓ tests/api-cronometro.test.ts > GET /api/cronometro > Cronômetro pausado responde 200 rodando false

**C3** - Sem Cronômetro, responde `200 {"rodando": false}` (AC 3)
Proof: run unit | ✓ tests/api-cronometro.test.ts > GET /api/cronometro > sem Cronômetro responde 200 rodando false

**C4** - Sem cookie ou com token inválido, responde `401 {"erro": "Sem sessão"}` sem `Location` (AC 4)
Proof: run unit | ✓ tests/api-cronometro.test.ts > GET /api/cronometro > sem cookie ou com token inválido responde 401 Sem sessão, sem Location

**C5** - Cada Usuário recebe o estado do próprio Cronômetro (AC 5)
Proof: run unit | ✓ tests/api-cronometro.test.ts > GET /api/cronometro > cada Usuário recebe o estado do próprio Cronômetro

**C6** - As respostas trazem `Cache-Control: no-store` (AC 6)
Proof: run unit | ✓ tests/api-cronometro.test.ts > GET /api/cronometro > 200 e 401 trazem Cache-Control no-store

**C7** - O `proxy` deixa `/api/cronometro` passar sem cookie e continua levando `/registros` sem cookie para `/entrar` (Landing door 2)
Proof: run unit | ✓ tests/proxy.test.ts > proxy > deixa /api/cronometro passar sem cookie e segue levando /registros ao login

### S2 - Os Sites bloqueados bloqueiam enquanto o Cronômetro roda

**C8** - Bloqueio ativo gera uma regra de redirecionamento por Site bloqueado, para a página de bloqueio com o domínio, cobrindo subdomínios e só esse domínio (AC 7)
Proof: run unit | ✓ tests/extensao.test.ts > regras de bloqueio > bloqueando, uma regra por site leva à página de bloqueio com o domínio
Proof: run unit | ✓ tests/extensao.test.ts > regras de bloqueio > casa o domínio e seus subdomínios, nunca outro domínio nem o caminho
Proof: run unit | ✓ tests/extensao.test.ts > regras de bloqueio > a página de bloqueio recebe o host tentado, não o Site bloqueado da lista

**C9** - Bloqueio inativo gera zero regras (AC 12)
Proof: run unit | ✓ tests/extensao.test.ts > regras de bloqueio > liberado, nenhuma regra

**C10** - A resposta da leitura vira estado, bloqueio e aviso: sem endereço, 401, rede, 500, 200 true e 200 false (AC 14, AC 15)
Proof: run unit | ✓ tests/extensao.test.ts > leitura do estado > cada resposta vira estado, bloqueio e aviso

**C11** - Ao bloquear, as abas já abertas num Site bloqueado são escolhidas para ir à página de bloqueio (AC 11)
Proof: run unit | ✓ tests/extensao.test.ts > regras de bloqueio > escolhe só as abas abertas em Sites bloqueados
Proof: walk - com instagram.com aberto numa aba, iniciar o Cronômetro e ver a aba ir para a página de bloqueio em até 30 s

**C12** - Abrir um Site bloqueado com o bloqueio ativo mostra a página de bloqueio em `.specs/features/bloqueio-de-sites/captures/1-pagina-de-bloqueio.png`, com o domínio tentado no texto (AC 8)
Proof: browser - reach the state, save `captures/1-pagina-de-bloqueio.running.png`

**C13** - No tema escuro do sistema, a página de bloqueio é a de `.specs/features/bloqueio-de-sites/captures/2-pagina-de-bloqueio-dark.png` (AC 9)
Proof: browser - reach the state, save `captures/2-pagina-de-bloqueio-dark.running.png`

**C14** - "Abrir o Estudo Livre" na página de bloqueio abre o endereço salvo na mesma aba (AC 10)
Proof: walk - na página de bloqueio, usar "Abrir o Estudo Livre" e ver a mesma aba no endereço salvo

**C15** - A extensão lê o estado a cada 30 s, ao abrir o navegador e ao salvar o endereço (AC 13)
Proof: walk - iniciar o Cronômetro e ver o bloqueio em até 30 s; pausar e ver a liberação em até 30 s; reabrir o navegador com o Cronômetro rodando e ver o bloqueio; salvar o endereço e ver o status na hora

**C16** - Clicar no ícone da extensão abre as opções (AC 16)
Proof: walk - clicar no ícone da extensão e ver as opções

**C17** - Sem conseguir ler o estado, o ícone mostra `!` com o título do motivo, e liberado sem erro não mostra aviso (AC 15)
Proof: run unit | ✓ tests/extensao.test.ts > leitura do estado > cada resposta vira estado, bloqueio e aviso
Proof: walk - sem sessão, ver o `!` no ícone e o título "Entre no Estudo Livre"

### S3 - As opções configuram o endereço e os Sites bloqueados

**C18** - Instalada, a extensão abre as opções com `instagram.com`, `reddit.com`, `x.com` e `twitter.com` e sem endereço (AC 17)
Proof: run unit | ✓ tests/extensao.test.ts > opções > a lista padrão tem instagram.com, reddit.com, x.com e twitter.com
Proof: walk - instalar a extensão num perfil novo e ver as opções abertas, com a lista padrão e o endereço vazio

**C19** - Com o bloqueio ativo, as opções são as de `.specs/features/bloqueio-de-sites/captures/3-opcoes-bloqueando.png` (AC 18)
Proof: browser - reach the state, save `captures/3-opcoes-bloqueando.running.png`

**C20** - Sem sessão, as opções são as de `.specs/features/bloqueio-de-sites/captures/4-opcoes-sem-sessao.png` (AC 19)
Proof: browser - reach the state, save `captures/4-opcoes-sem-sessao.running.png`

**C21** - O status das opções mostra, por estado, o Chip e o texto: Bloqueando (lime), Liberado (neutro), Entre no Estudo Livre, Configure o endereço do Estudo Livre e Estudo Livre fora do ar (rosa) (AC 18, AC 19, AC 20, AC 21)
Proof: run unit | ✓ tests/extensao.test.ts > opções > o status mostra o Chip e o texto de cada estado

**C22** - "Salvar endereço" pede a permissão de acesso ao endereço, salva e lê o estado na hora (AC 22)
Proof: run unit | ✓ tests/extensao.test.ts > opções > salvar endereço pede a permissão, salva a origem e lê o estado
Proof: walk - digitar o endereço, usar "Salvar endereço" e ver o status mudar

**C23** - Endereço que não é URL `http` ou `https` é recusado com "Informe o endereço completo, como http://100.87.56.61:3100." e não é salvo (AC 23)
Proof: run unit | ✓ tests/extensao.test.ts > opções > endereço inválido é recusado e nada é salvo

**C24** - Permissão negada não salva e mostra "Sem a permissão, a extensão não consegue ler o Cronômetro." (AC 24)
Proof: run unit | ✓ tests/extensao.test.ts > opções > permissão negada não salva e explica

**C25** - "Adicionar" guarda só o domínio em minúsculas, sem `www.`, protocolo, caminho ou porta (AC 25)
Proof: run unit | ✓ tests/extensao.test.ts > opções > adicionar guarda só o domínio
Proof: walk - adicionar "https:// www.YouTube.com/watch?v=1" sem o espaço e ver "youtube.com" na lista, bloqueado na hora com o Cronômetro rodando

**C26** - Site repetido ou inválido não entra: "Esse site já está na lista." ou "Informe um site, como exemplo.com." (AC 26)
Proof: run unit | ✓ tests/extensao.test.ts > opções > site repetido ou inválido não entra e explica

**C27** - "Remover" tira o site da lista (AC 27)
Proof: run unit | ✓ tests/extensao.test.ts > opções > remover tira só o site escolhido
Proof: walk - usar "Remover" em reddit.com com o Cronômetro rodando e abrir reddit.com

**C28** - Sem nenhum site, as opções mostram "Nenhum site bloqueado." (AC 28)
Proof: walk - remover todos os sites e ver "Nenhum site bloqueado."

**C29** - "Importar distratores comuns" acrescenta os que faltam, sem remover nem reordenar: 4 padrão → +13 e "13 sites adicionados."; vazia → 17; `meusite.com` fica (AC 29)
Proof: run unit | ✓ tests/extensao.test.ts > distratores comuns > importar acrescenta só os que faltam, sem tirar nem reordenar
Proof: walk - usar "Importar distratores comuns" com a lista padrão e ver "13 sites adicionados."

**C30** - Com todos já na lista, importar não muda nada e mostra "Todos os distratores comuns já estão na lista." (AC 30)
Proof: run unit | ✓ tests/extensao.test.ts > distratores comuns > com todos na lista, nada muda e explica

**C31** - A lista Distratores comuns tem os 17 sites do plano e não tem `youtube.com` (AC 31)
Proof: run unit | ✓ tests/extensao.test.ts > distratores comuns > são os 17 do plano, sem youtube.com

**C32** - Os tokens de cor e tipografia da extensão são os do `theme.css` e do `typography.css` do app (claro suave e escuro), gerados e não copiados à mão (Assumptions: visual)
Proof: run unit | ✓ tests/extensao.test.ts > tokens > tokens.css da extensão está em dia com o tema do app

**C33** - A imagem Docker não leva a extensão (Landing door 4)
Proof: `grep -qx "extensao" .dockerignore && ! grep -n "extensao" Dockerfile`

## Coverage

| Set (size) | Member -> proof | Unproven |
| --- | --- | --- |
| `GET /api/cronometro` statuses (2) | 200 C1 C2 C3 · 401 C4 | - |
| rodando, AC 1 (3 examples) | Livre rodando C1 · Pomodoro além da Meta C1 · pausado C2 | - |
| 401, AC 4 (3 examples) | sem cookie C4 · token inválido C4 · cookie válido C1 | - |
| leitura → estado, AC 14/15 (6) | sem endereço C10 · 401 C10 · 500 C10 · rede C10 · 200 true C10 · 200 false C10 | - |
| URL casada, AC 7 (4 examples) | www.instagram.com/reels C8 · instagram.com C8 · notinstagram.com C8 · example.com/instagram.com C8 | - |
| status das opções (5) | Bloqueando C21 · Liberado C21 · Entre no Estudo Livre C21 · Configure o endereço C21 · fora do ar C21 | - |
| normalizar site, AC 25 (3 examples) | YouTube com protocolo C25 · news.ycombinator.com C25 · tiktok.com/ C25 | - |
| site recusado, AC 26 (3 examples) | Instagram.com repetido C26 · exemplo C26 · vazio C26 | - |
| importar, AC 29 (3 examples) | padrão → +13 C29 · vazia → 17 C29 · meusite.com fica C29 | - |
| source controls: página de bloqueio (1) | "Abrir o Estudo Livre" C14 | - |
| source controls: opções (5) | "Salvar endereço" C22 · "Importar distratores comuns" C29 · "Remover" C27 · campo + "Adicionar" C25 · ícone da extensão C16 | - |
| Landing doors (4) | 1 contrato C1-C6 · 2 proxy C7 · 3 na dúvida libera C10 · 4 fora da imagem C33 | - |
| leituras do estado, AC 13 (3 gatilhos) | 30 s C15 · abrir o navegador C15 · salvar endereço C15 C22 | - |

## Swept

- validation: C23, C25, C26
- failure modes: C10 (qualquer falha libera)
- idempotency: C29, C30 (importar de novo não duplica); C26 (adicionar repetido)
- authorization: C4, C5
- concurrency: n/a - a extensão reaplica o estado inteiro a cada leitura; leituras concorrentes deixam o resultado da última
- data lifecycle: C18; endereço e lista no armazenamento local da extensão, que some ao remover a extensão (Out of scope: backup)
- dependency failure: C10, C17
- state transitions: C9, C10, C15
- observability: n/a - o aviso no ícone (C17) e o status das opções (C21) são a observabilidade de um Usuário só

## Handoff

- **Settled mid-build:** none
- **Dispatched:** Verifier round 1 at `08c500d` (returned: 2 findings, closed by `3f23e9a` and `f29b5e4`); screens round 1 at `08c500d` (returned: 4 matches); screens round 2 at `f29b5e4` (returned: 4 matches)
- **Boundary:** C1-C7 closed at `50abe8d`; C8-C33 closed at the extension commit
- **Abandoned:** redirecionar com `extensionPath` fixo por Site bloqueado (mostrava o item da lista, não o host tentado); `regexFilter` sem `.*$` (o navegador troca só o trecho casado e o caminho ia colado no host, achado no walk)
- **Walked:** app buildado em `next start -H 0.0.0.0 -p 3110` (a 3100 estava ocupada por outra worktree) contra Postgres 17 descartável, `BETTER_AUTH_URL=http://100.87.56.61:3110`; Chromium do Playwright, 1440x960, com a pasta `extensao/` carregada num perfil novo, dirigido por um script. Instalada, a extensão abriu as opções com instagram.com, reddit.com, x.com e twitter.com, endereço vazio, Chip "Configure o endereço do Estudo Livre" e o ícone com `!` e esse título (C18, C17). "100.87.56.61:3110" mostrou "Informe o endereço completo, como http://100.87.56.61:3100." (C23); `http://100.87.56.61:3110/hoje` foi salvo como a origem e o status virou "Liberado" na hora, sem aviso no ícone (C22, C15). Cadastrei Marina Costa, criei o Ciclo "TRT 2ª Região" com Direito do Trabalho, abri instagram.com numa aba e usei "Iniciar cronômetro" na Hoje: 26 s depois a extensão estava bloqueando e a aba do Instagram foi para `bloqueio.html?site=instagram.com` (C15, C11). www.instagram.com/reels foi para a página de bloqueio com "instagram.com volta a abrir quando você pausar, parar ou descartar o Cronômetro." (C12, C13 claro e escuro, `.running.png` salvos); example.com/instagram.com abriu normal (C8). "Abrir o Estudo Livre" levou a mesma aba ao Estudo Livre (C14). Opções com "Bloqueando" (C19, `.running.png`); "Importar distratores comuns" mostrou "13 sites adicionados." com 17 na lista e, de novo, "Todos os distratores comuns já estão na lista." (C29, C30); `https://www.YouTube.com/watch?v=1` entrou como youtube.com, repetido mostrou "Esse site já está na lista.", e youtube.com foi bloqueado na hora (C25, C26); "Remover reddit.com" e reddit.com abriu normal (C27); removendo todos apareceu "Nenhum site bloqueado." (C28). Fechei e reabri o navegador com o Cronômetro rodando: bloqueando em 0,5 s (C15). "Pausar" na Hoje: liberado em 30 s e zero regras (C15, C9). Sem cookies: 30 s depois o ícone mostrou `!` com "Entre no Estudo Livre" e as opções o Chip rosa e "Sem sessão no Estudo Livre: os sites ficam liberados até você entrar." (C17, C20, `.running.png`). Depois das correções (`f29b5e4`), walk repetido e as quatro imagens retiradas: instagram.com/reels → `?site=instagram.com`, old.reddit.com/r/brasil → `?site=old.reddit.com`, aba aberta em www.instagram.com → `?site=www.instagram.com` (C8, C11, C12). C16 (clicar no ícone) não dá para clicar pelo Playwright, que não alcança a barra do navegador: fica para o Usuário no Helium; o código só chama `openOptionsPage` no clique.
