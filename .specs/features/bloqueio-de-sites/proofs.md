# bloqueio-de-sites proofs

**HEAD**: 9660752
**Tree**: clean
**Shell**: /bin/sh
**Result**: 44 pass, 0 fail

| Check | Proof | Result |
| --- | --- | --- |
| C1 | `run unit / ✓ tests/api-cronometro.test.ts > GET /api/cronometro > Cronômetro rodando, Livre ou Pomodoro além d` | pass |
| C2 | `run unit / ✓ tests/api-cronometro.test.ts > GET /api/cronometro > Cronômetro pausado responde 200 rodando fals` | pass |
| C3 | `run unit / ✓ tests/api-cronometro.test.ts > GET /api/cronometro > sem Cronômetro responde 200 rodando false` | pass |
| C4 | `run unit / ✓ tests/api-cronometro.test.ts > GET /api/cronometro > sem cookie ou com token inválido responde 40` | pass |
| C5 | `run unit / ✓ tests/api-cronometro.test.ts > GET /api/cronometro > cada Usuário recebe o estado do próprio Cron` | pass |
| C6 | `run unit / ✓ tests/api-cronometro.test.ts > GET /api/cronometro > 200 e 401 trazem Cache-Control no-store` | pass |
| C7 | `run unit / ✓ tests/proxy.test.ts > proxy > deixa /api/cronometro passar sem cookie e segue levando /registros ` | pass |
| C8 | `run unit / ✓ tests/extensao.test.ts > regras de bloqueio > bloqueando, uma regra por site leva à página de blo` | pass |
| C8 | `run unit / ✓ tests/extensao.test.ts > regras de bloqueio > casa o domínio e seus subdomínios, nunca outro domí` | pass |
| C8 | `run unit / ✓ tests/extensao.test.ts > regras de bloqueio > a página de bloqueio recebe o host tentado, não o S` | pass |
| C9 | `run unit / ✓ tests/extensao.test.ts > regras de bloqueio > liberado, nenhuma regra` | pass |
| C10 | `run unit / ✓ tests/extensao.test.ts > leitura do estado > cada resposta vira estado, bloqueio e aviso` | pass |
| C11 | `run unit / ✓ tests/extensao.test.ts > regras de bloqueio > escolhe só as abas abertas em Sites bloqueados` | pass |
| C11 | `walk - com instagram.com aberto numa aba, iniciar o Cronômetro e ver a aba ir para a página de bloqueio em até` | pass (Walked) |
| C12 | `browser - reach the state, save captures/1-pagina-de-bloqueio.running.png` | pass |
| C13 | `browser - reach the state, save captures/2-pagina-de-bloqueio-dark.running.png` | pass |
| C14 | `walk - na página de bloqueio, usar "Abrir o Estudo Livre" e ver a mesma aba no endereço salvo` | pass (Walked) |
| C15 | `walk - iniciar o Cronômetro e ver o bloqueio em até 30 s; pausar e ver a liberação em até 30 s; reabrir o nave` | pass (Walked) |
| C16 | `walk - clicar no ícone da extensão e ver as opções` | pass (Walked) |
| C17 | `run unit / ✓ tests/extensao.test.ts > leitura do estado > cada resposta vira estado, bloqueio e aviso` | pass |
| C17 | `walk - sem sessão, ver o ! no ícone e o título "Entre no Estudo Livre"` | pass (Walked) |
| C18 | `run unit / ✓ tests/extensao.test.ts > opções > a lista padrão tem instagram.com, reddit.com, x.com e twitter.c` | pass |
| C18 | `walk - instalar a extensão num perfil novo e ver as opções abertas, com a lista padrão e o endereço vazio` | pass (Walked) |
| C19 | `browser - reach the state, save captures/3-opcoes-bloqueando.running.png` | pass |
| C20 | `browser - reach the state, save captures/4-opcoes-sem-sessao.running.png` | pass |
| C21 | `run unit / ✓ tests/extensao.test.ts > opções > o status mostra o Chip e o texto de cada estado` | pass |
| C22 | `run unit / ✓ tests/extensao.test.ts > opções > salvar endereço pede a permissão, salva a origem e lê o estado` | pass |
| C22 | `walk - digitar o endereço, usar "Salvar endereço" e ver o status mudar` | pass (Walked) |
| C23 | `run unit / ✓ tests/extensao.test.ts > opções > endereço inválido é recusado e nada é salvo` | pass |
| C24 | `run unit / ✓ tests/extensao.test.ts > opções > permissão negada não salva e explica` | pass |
| C25 | `run unit / ✓ tests/extensao.test.ts > opções > adicionar guarda só o domínio` | pass |
| C25 | `walk - adicionar "https:// www.YouTube.com/watch?v=1" sem o espaço e ver "youtube.com" na lista, bloqueado na ` | pass (Walked) |
| C26 | `run unit / ✓ tests/extensao.test.ts > opções > site repetido ou inválido não entra e explica` | pass |
| C27 | `run unit / ✓ tests/extensao.test.ts > opções > remover tira só o site escolhido` | pass |
| C27 | `walk - usar "Remover" em reddit.com com o Cronômetro rodando e abrir reddit.com` | pass (Walked) |
| C28 | `walk - remover todos os sites e ver "Nenhum site bloqueado."` | pass (Walked) |
| C29 | `run unit / ✓ tests/extensao.test.ts > distratores comuns > importar acrescenta só os que faltam, sem tirar nem` | pass |
| C29 | `walk - usar "Importar distratores comuns" com a lista padrão e ver "13 sites adicionados."` | pass (Walked) |
| C30 | `run unit / ✓ tests/extensao.test.ts > distratores comuns > com todos na lista, nada muda e explica` | pass |
| C31 | `run unit / ✓ tests/extensao.test.ts > distratores comuns > são os 17 do plano, sem youtube.com` | pass |
| C32 | `run unit / ✓ tests/extensao.test.ts > tokens > tokens.css da extensão está em dia com o tema do app` | pass |
| C33 | `grep -qx "extensao" .dockerignore && ! grep -n "extensao" Dockerfile` | pass |
| Build | `npm run typecheck` | pass |
| Build | `npm run build` | pass |

## Output

`Run unit` - exit 0

```

stderr | tests/api-cronometro.test.ts > GET /api/cronometro > sem Cronômetro responde 200 rodando false
2026-12-09T00:27:25.518Z WARN [Better Auth]: [better-auth] Base URL is not set. Set the baseURL option or BETTER_AUTH_URL env, or use a dynamic baseURL with allowedHosts for multi-host setups. Without it the origin is derived from the incoming request, and callbacks and redirects may not work correctly.

stderr | tests/api-cronometro.test.ts > GET /api/cronometro > sem cookie ou com token inválido responde 401 Sem sessão, sem Location
2026-12-09T00:27:25.634Z WARN [Better Auth]: [better-auth] Base URL is not set. Set the baseURL option or BETTER_AUTH_URL env, or use a dynamic baseURL with allowedHosts for multi-host setups. Without it the origin is derived from the incoming request, and callbacks and redirects may not work correctly.

stderr | tests/api-cronometro.test.ts > GET /api/cronometro > cada Usuário recebe o estado do próprio Cronômetro
2026-12-09T00:27:25.711Z WARN [Better Auth]: [better-auth] Base URL is not set. Set the baseURL option or BETTER_AUTH_URL env, or use a dynamic baseURL with allowedHosts for multi-host setups. Without it the origin is derived from the incoming request, and callbacks and redirects may not work correctly.

stderr | tests/api-cronometro.test.ts > GET /api/cronometro > cada Usuário recebe o estado do próprio Cronômetro
2026-12-09T00:27:25.761Z WARN [Better Auth]: [better-auth] Base URL is not set. Set the baseURL option or BETTER_AUTH_URL env, or use a dynamic baseURL with allowedHosts for multi-host setups. Without it the origin is derived from the incoming request, and callbacks and redirects may not work correctly.

stderr | tests/api-cronometro.test.ts > GET /api/cronometro > 200 e 401 trazem Cache-Control no-store
2026-12-09T00:27:25.979Z WARN [Better Auth]: [better-auth] Base URL is not set. Set the baseURL option or BETTER_AUTH_URL env, or use a dynamic baseURL with allowedHosts for multi-host setups. Without it the origin is derived from the incoming request, and callbacks and redirects may not work correctly.
```

`grep -qx "extensao" .dockerignore && ! grep -n "extensao" Dockerfile` - exit 0

```
(no output)
```
