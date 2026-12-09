# Bloqueio de sites verification

**Verdict**: FAIL
**Proofs**: `proofs.md` at 08c500d
**Verifier**: independent sub-agent (author != verifier)

## Checks

| Check | Test | Holds |
| --- | --- | --- |
| C1 | `api-cronometro.test.ts` `Cronômetro rodando, Livre ou Pomodoro além da Meta, responde 200 rodando true` | yes - Livre and Pomodoro 50 min at 52 min, status and body; C2/C3 catch an always-true route |
| C2 | `api-cronometro.test.ts` `Cronômetro pausado responde 200 rodando false` | yes |
| C3 | `api-cronometro.test.ts` `sem Cronômetro responde 200 rodando false` | yes - `toEqual` on status and body |
| C4 | `api-cronometro.test.ts` `sem cookie ou com token inválido responde 401 Sem sessão, sem Location` | yes - both cases, body and `location` null |
| C5 | `api-cronometro.test.ts` `cada Usuário recebe o estado do próprio Cronômetro` | yes - A true, B false in the same DB |
| C6 | `api-cronometro.test.ts` `200 e 401 trazem Cache-Control no-store` | yes - asserts on both statuses |
| C7 | `proxy.test.ts` `deixa /api/cronometro passar sem cookie e segue levando /registros ao login` | yes - matcher regex excludes exactly `/api/cronometro` (probe: `/api/backup`, `/api/cronometrox` still matched) |
| C8 | `extensao.test.ts` `bloqueando, uma regra por site leva à página de bloqueio com o domínio` + `casa o domínio e seus subdomínios, nunca outro domínio nem o caminho` | yes - first asserts exact DNR rules (`requestDomains` gives the subdomain match in the browser); second proves the same match in `siteDaUrl` (tab layer) on the plan's four URLs |
| C9 | `extensao.test.ts` `liberado, nenhuma regra` | yes - `[]`; `sw.js` removes every dynamic rule before adding |
| C10 | `extensao.test.ts` `cada resposta vira estado, bloqueio e aviso` | yes - all six cases plus status 0 (redirect: manual) and non-JSON 200 |
| C11 | `extensao.test.ts` `escolhe só as abas abertas em Sites bloqueados` + walk "com instagram.com aberto numa aba, iniciar o Cronômetro..." | yes - `sw.js` queries all tabs (`tabs` permission) and updates each chosen id |
| C12 | browser - reach the state, save `captures/1-pagina-de-bloqueio.running.png` | see Findings - `bloqueio.js` shows the list entry, not the attempted host |
| C13 | browser - reach the state, save `captures/2-pagina-de-bloqueio-dark.running.png` | yes by wiring (picture judged in screens.md) |
| C14 | walk - na página de bloqueio, usar "Abrir o Estudo Livre" e ver a mesma aba no endereço salvo | yes - `bloqueio.js` sets `location.href` to the saved origin |
| C15 | walk - iniciar o Cronômetro e ver o bloqueio em até 30 s; pausar...; reabrir o navegador...; salvar o endereço... | yes - alarm `periodInMinutes: 0.5`, `onStartup`, `storage.onChanged` on `endereco` and the `ler-estado` message |
| C16 | walk - clicar no ícone da extensão e ver as opções | yes - no `default_popup`, `action.onClicked` opens options |
| C17 | `extensao.test.ts` `cada resposta vira estado, bloqueio e aviso` + walk "sem sessão, ver o ! no ícone..." | yes - `aviso` per reason asserted; `sw.js` maps it to badge `!` and title |
| C18 | `extensao.test.ts` `a lista padrão tem instagram.com, reddit.com, x.com e twitter.com` + walk "instalar a extensão num perfil novo..." | yes - `onInstalled` `install` stores `SITES_PADRAO`, sets no `endereco`, opens options |
| C19 | browser - reach the state, save `captures/3-opcoes-bloqueando.running.png` | yes by wiring (picture judged in screens.md) |
| C20 | browser - reach the state, save `captures/4-opcoes-sem-sessao.running.png` | yes by wiring (picture judged in screens.md) |
| C21 | `extensao.test.ts` `o status mostra o Chip e o texto de cada estado` | yes - exact color, chip and text for all five states |
| C22 | `extensao.test.ts` `salvar endereço pede a permissão, salva a origem e lê o estado` + walk "digitar o endereço, usar Salvar endereço..." | yes - `permissions.request` is the first await, so it keeps the user gesture |
| C23 | `extensao.test.ts` `endereço inválido é recusado e nada é salvo` | yes - four invalid inputs, message exact, no permission and no save |
| C24 | `extensao.test.ts` `permissão negada não salva e explica` | yes |
| C25 | `extensao.test.ts` `adicionar guarda só o domínio` + walk "adicionar https://www.YouTube.com/watch?v=1..." | yes - protocol, `www.`, path, port, case; applied on the spot via `storage.onChanged` |
| C26 | `extensao.test.ts` `site repetido ou inválido não entra e explica` | yes - plan's three examples plus `www.` duplicate |
| C27 | `extensao.test.ts` `remover tira só o site escolhido` + walk "usar Remover em reddit.com com o Cronômetro rodando..." | yes |
| C28 | walk - remover todos os sites e ver "Nenhum site bloqueado." | yes - `#vazia` with the exact text, `hidden = sites.length > 0` |
| C29 | `extensao.test.ts` `importar acrescenta só os que faltam, sem tirar nem reordenar` + walk | yes - 13 and message, first four unchanged, empty → exact 17, `meusite.com` stays first |
| C30 | `extensao.test.ts` `com todos na lista, nada muda e explica` | yes - `toEqual` on list and message |
| C31 | `extensao.test.ts` `são os 17 do plano, sem youtube.com` | yes - exact list |
| C32 | `extensao.test.ts` `tokens.css da extensão está em dia com o tema do app` | yes - file equals generator output from the app's CSS |
| C33 | `! grep -n "extensao" Dockerfile` | no - looser than the claim: passes on any Dockerfile that does not spell the folder name (a final-stage `COPY . .` would ship it and still pass). The claim holds today: the final stage copies named dirs only |

## Findings

| Finding | Evidence | Fix | Closed |
| --- | --- | --- | --- |
| The blocked page shows the list entry, not the domain the Usuário tried (AC 8: "com o domínio tentado") | `regras.js` `regrasDeBloqueio` builds `extensionPath: /bloqueio.html?site=${dominio}` from the list entry, and `sw.js` passes `siteDaUrl(...)` (also the entry). Visiting `old.reddit.com` shows "reddit.com" | use a `regexFilter` + `regexSubstitution` rule (or the tab's hostname for open tabs) to carry the real host, or reword AC 8/C12 to "o Site bloqueado" | `3f23e9a` + `f29b5e4` (regexFilter casa a URL inteira; o walk achou que só o trecho casado era trocado) - C8 `a página de bloqueio recebe o host tentado, não o Site bloqueado da lista`; walk: old.reddit.com → `?site=old.reddit.com` |
| C33's proof does not hold the claim | `! grep -n "extensao" Dockerfile` stays green if the final stage did `COPY --from=build /app .` | prove it on the image layer, e.g. add `extensao` to `.dockerignore` and grep that, or assert that the final stage only copies named paths | `3f23e9a` - C33 proof `grep -qx "extensao" .dockerignore && ! grep -n "extensao" Dockerfile` |

Own examples, all as the plan expects: `normalizarSite("WWW.Instagram.COM:443/")` → `instagram.com`, `"x.com?ref=1"` → `x.com`, `"localhost"`/`"192.168.0.1"`/`"//reddit.com"` → refused; `siteDaUrl` with uppercase host, a port or `user@` → matched, `instagram.com.evil.net` → null; `interpretarLeitura` 403/302/`rodando: "true"` → fora-do-ar; DB at HEAD: Pomodoro paused after the Meta → false, resumed → true, discarded → false, stopped → false.
