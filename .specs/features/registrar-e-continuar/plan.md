# Registrar e continuar

**Approved**: 2026-12-14 - user: "Aprovado, pode implementar"
**Settled mid-build:** none
**Review:** sent at 48f09ab
**Fix pass:** done - o Cronômetro ganha `iniciado_em` e o Registro só leva o trecho se o Cronômetro ainda é o mesmo (finding 1: formulário de um Cronômetro descartado tirava tempo do seguinte); o Tópico da Revisão só sai do Cronômetro quando o Registro parcial é dele (nota do critério 12); o Aviso de Volta fechada num Registro parcial diz também "O cronômetro continua."
**Break the plan:** round 1 - critical: 1 - (C) a guarda só olhava o fim do trecho: dois formulários abertos em momentos diferentes gravavam o mesmo trecho duas vezes; o formulário agora leva também `desde` e o servidor exige `registrado = desde` (Must never 1, critérios 6, 7); (H) criterio 14 quebrava "Parar e descansar", que não abria o Descanso: `descansar` e `pararERegistrar` entram em shared code e o critério 14 cobre os dois; (H) arredondar cada trecho perdia até 30 s por trecho: a marca avança pelos minutos sugeridos × 60, e a sobra passa para o próximo (critério 16)

## Problem

Hoje o Cronômetro só abre um Registro de estudo quando o Usuário para (`pararCronometro`, `src/casos-de-uso/cronometro.ts`), e o Registro que sai dele fica preso à Matéria do Cronômetro (`isDisabled={cronometrado}` em `src/app/formulario-de-registro.tsx`). Num Pomodoro de 50 min em que o Usuário estuda mais de uma Matéria ou cumpre uma Revisão no meio, ele tem de parar, registrar e iniciar de novo. Com isso a contagem até a Meta do pomodoro recomeça do zero, a Meta passa a valer por Matéria e não pelo bloco de foco, e a Extensão de bloqueio libera os sites entre um Cronômetro e outro. A evidência é o pedido do Usuário (issue #52): "passou 15 minutos do Pomodoro. Se eu registro uma matéria estudada, essa matéria vai receber os 15 minutos, porém o Pomodoro vai continuar girando."

Quando isto sair, o Usuário registra o que estudou até agora sem parar o Cronômetro: o Registro recebe o tempo desde o último registro, e o Pomodoro segue contando até a Meta com os sites ainda bloqueados.

## Must never

| Must never | Mechanism | Criterion |
| --- | --- | --- |
| O mesmo trecho de tempo entrar em dois Registros (dois cliques, dois aparelhos, registrar e continuar seguido de parar) | o formulário leva `desde` (o registrado de quando abriu) e `ate`; `registrarEstudo` trava a linha do Cronômetro e só grava se o Cronômetro é o mesmo (`iniciado_em = inicio`), `registrado = desde` e `ate <= tempo estudado agora`, e avança `registrado` na mesma transação | 6, 7 |
| Tempo estudado se perder ao cancelar o formulário ou quando a gravação falha | `registrado` só muda na transação que insere o Registro | 5, 8 |
| Registrar e continuar zerar ou pausar o Cronômetro, ou mudar a contagem até a Meta | a operação não toca `acumuladoSegundos` nem `rodandoDesde` | 3, 4 |
| A Extensão de bloqueio liberar os sites durante ou depois de um Registro parcial | o Cronômetro continua com `rodandoDesde`; `/api/cronometro` lê o mesmo campo | 4 |
| O valor `ate` mandado pelo navegador gravar tempo que não foi estudado | `ate` é validado no servidor contra o tempo estudado calculado no banco | 7 |
| O Usuário registrar à mão, por outro botão "Registrar", o mesmo tempo que o Cronômetro ainda vai oferecer | com Cronômetro existente, `abrirRegistro` em `app/cronometro.tsx` abre o formulário pelo mesmo caminho de "Registrar e continuar" (`trechoDoCronometro`), não o manual | 17 |
| Registros parciais somarem menos (ou mais) que o tempo estudado por causa do arredondamento | a marca avança pelos minutos arredondados × 60, não até `ate`; a sobra fica para o próximo trecho | 16 |
| "Parar e descansar" terminar o Pomodoro sem Descanso e sem Aviso | o retorno de Parar sem tempo a registrar é tratado em `descansar` e `pararERegistrar` | 14 |

## External behavior

None - nada fora do app é chamado; a Extensão de bloqueio é do próprio repositório e só lê `/api/cronometro`, que não muda.

## Shape

Reutiliza o formulário de Registro de estudo, a ação `registrar`, a regra única de tempo `segundosAte` e o Cronômetro que já existe; nada de modal ou tabela nova. As regras (trecho, `ate`, guarda contra trecho duplicado, o que Parar sugere) ficam em `src/casos-de-uso/cronometro.ts` e `src/casos-de-uso/estudo.ts`, que os testes de `tests/` exercitam contra o Postgres.

1. O Usuário usa "Registrar e continuar" no cartão -> `acoes-cronometro` (exists) chama `trechoDoCronometro` (new) em `casos-de-uso/cronometro` (exists): lê o Cronômetro sem pausar e devolve Matéria, Tópico, `desde` (o registrado atual), `ate` (tempo estudado agora, em segundos) e a duração sugerida, `ate - desde` arredondado em minutos
2. `ProvedorDoCronometro` em `app/cronometro.tsx` (exists) abre `RegistroDeEstudo` (exists) com a sugestão; o formulário manda `cronometro=continuar`, `desde` e `ate`
3. `registrar` em `app/acoes-estudo.ts` (exists) -> `registrarEstudo` (exists) trava o Cronômetro, confere `registrado = desde` e `ate <= tempo agora`, insere o Registro, avança o tempo registrado pelos minutos sugeridos × 60 (door 1) e limpa o Tópico da Revisão
4. Parar: `pararCronometro` (exists) pausa e sugere `tempo - registrado`; o formulário manda `cronometro=parar`, `desde` e `ate`; `registrarEstudo` faz a mesma conferência e apaga o Cronômetro
5. out: o cartão relê o servidor e segue contando; `/api/cronometro` (exists) continua respondendo `rodando: true`

```mermaid
sequenceDiagram
    participant C as ProvedorDoCronometro e RegistroDeEstudo
    participant A as acoes-cronometro / acoes-estudo
    participant U as casos-de-uso (cronometro, estudo)
    participant B as Postgres
    C->>A: 1. Registrar e continuar
    A->>U: 1. trechoDoCronometro
    U->>B: 1. lê tempo e registrado
    U-->>C: 2. sugestão (duração, ate)
    C->>A: 3. registrar(formulário, continuar, ate)
    A->>U: 3. registrarEstudo
    U->>B: 3. trava Cronômetro, insere Registro, registrado = ate
    C->>A: 4. Parar e registrar
    A->>U: 4. pararCronometro / registrarEstudo(parar, ate)
    U->>B: 4. insere Registro, apaga Cronômetro
    U-->>C: 5. Cronômetro relido
```

**Changes underneath**

| Front | What changes |
| --- | --- |
| domain | **Cronômetro** "ao parar abre um registro" passa a "ao parar ou com Registrar e continuar abre um registro com o tempo ainda não registrado"; novo termo **Registrar e continuar** no `CONTEXT.md` |
| stored data | coluna nova `cronometro.registrado_segundos`, default 0: as linhas existentes ficam com 0 e se comportam como hoje; nada a migrar |
| readers | o cartão do Cronômetro (`app/cronometro.tsx`) mostra o tempo já registrado (critério 10); `/api/cronometro` não muda (critério 4); o backup não guarda o Cronômetro e a importação é recusada com ele ativo (AD-036) - Out of scope |
| shared code | `pararCronometro` passa a descontar `registrado` e a devolver `ate` - callers: `src/app/acoes-cronometro.ts`, `tests/cronometro.test.ts`, `tests/pomodoro.test.ts` (critério 9) |
| shared code | `registrarEstudo` opção `cronometro` deixa de ser `true` e vira `{ modo: "continuar" \| "parar", ate }`; apagar o Cronômetro deixa de exigir a mesma Matéria - callers: `src/app/acoes-estudo.ts`, `tests/cronometro.test.ts` (critérios 5-9, 11) |
| shared code | `pararERegistrar` e `descansar` em `src/app/cronometro.tsx` tratam Parar sem tempo a registrar: mostram o Aviso, e `descansar` começa o Descanso mesmo assim (critério 14) |
| shared code | `abrirRegistro` em `src/app/cronometro.tsx` passa a abrir o trecho do Cronômetro quando ele existe - callers: `src/app/cartao-do-ciclo.tsx:69` (+ Registrar da Próxima etapa), `src/app/lista-etapas.tsx:100` (Registrar da Etapa), `src/app/acoes-da-hoje.tsx:18,29` (Registrar estudo), `src/app/navegacao.tsx:250` (+ do celular), `src/app/cartao-de-revisoes.tsx:42` e `src/app/tabela-de-revisoes.tsx:19` (Registrar da Revisão) (critério 17) |
| shared code | `CronometroAtivo` ganha `registradoSegundos` - callers: `src/app/(app)/layout.tsx`, `src/app/api/cronometro/responder.ts`, `tests/cronometro.test.ts:49` (o `toEqual` muda com a forma) |
| shared code | `SugestaoDeRegistro` / `CronometroParado` ganham `desde`, `ate` e `modo` - callers: `src/app/cronometro.tsx`, `src/app/formulario-de-registro.tsx` |
| shared code | `CAMPO_CRONOMETRO` em `src/app/campos-do-registro.ts` passa a levar o modo, e o formulário ganha os campos `desde` e `ate` - caller: `src/app/acoes-estudo.ts` |

```mermaid
erDiagram
    USER ||--o| CRONOMETRO : "tem no máximo um"
    MATERIA ||--o{ CRONOMETRO : "é estudada por"
    TOPICO |o--o{ CRONOMETRO : "Revisão em curso"
    MATERIA ||--o{ REGISTRO_DE_ESTUDO : "recebe"
```

New: nada de entidade ou relação; um campo no Cronômetro (door 1).

```mermaid
stateDiagram-v2
    [*] --> Rodando : Iniciar (registrado = 0)
    Rodando --> Pausado : Pausar
    Pausado --> Rodando : Retomar
    Rodando --> Rodando : Registrar e continuar salvo (registrado += minutos × 60)
    Pausado --> Pausado : Registrar e continuar salvo (registrado += minutos × 60)
    Rodando --> Pausado : Parar (abre o registro)
    Pausado --> [*] : Registro do Parar salvo
    Pausado --> [*] : Parar sem tempo a registrar
    Rodando --> [*] : Descartar
    Pausado --> [*] : Descartar
```

## Surface

None - nada consumido fora do app; as server actions novas ou alteradas só são chamadas pelas telas, e `/api/cronometro` mantém a forma.

## Landing

| One-way door | Literal shape | Alternative rejected |
| --- | --- | --- |
| 2. identidade do Cronômetro, achada na revisão | `iniciado_em timestamptz not null default now()` em `cronometro` (migração `drizzle/0014_cronometro_iniciado_em.sql`), gravado com o instante de Iniciar; o formulário leva `inicio` | um id novo na linha: a chave é o Usuário e nada mais lê o id; o instante de início já identifica o Cronômetro |
| 1. tempo já registrado guardado no Cronômetro | `registrado_segundos integer not null default 0` em `cronometro` (migração `drizzle/0013_*.sql`) | descontar o trecho de `acumulado_segundos`: zeraria a contagem até a Meta e o relógio que o Usuário vê, que é o que o pedido quer manter |

- Nothing else in this change is hard to reverse

## Criteria

### S1: registrar e continuar com o Pomodoro rodando (P1)

O Usuário registra o trecho estudado e o Pomodoro continua até a Meta.

**Acceptance Criteria**

1. WHILE o Usuário tem um Cronômetro (rodando ou pausado), the cartão do Cronômetro na Sidebar e no topo da Hoje SHALL mostrar o botão "Registrar e continuar" como em `.specs/features/registrar-e-continuar/captures/1-cartao-rodando.png` e, no celular, `.specs/features/registrar-e-continuar/captures/4-celular.png`
2. WHEN o Usuário usa "Registrar e continuar" THEN o sistema SHALL abrir "Registrar estudo" com a duração igual ao tempo estudado desde o último Registro do Cronômetro (ou desde o início), arredondado em minutos, e o Cronômetro SHALL seguir rodando enquanto o formulário está aberto; o modal é o de `.specs/features/registrar-e-continuar/captures/2-registro-aberto.png`
   - iniciado em T0, sem registro, aberto aos 15:20 → 15 min; com um registro até 15:00, aberto aos 32:40 → 18 min
3. WHEN o Usuário salva o Registro aberto por "Registrar e continuar" THEN o sistema SHALL gravar o Registro, manter o Cronômetro no mesmo estado (rodando ou pausado), com o mesmo tempo estudado e a mesma Meta, e mostrar o Aviso "Estudo registrado em <Matéria>. O cronômetro continua.", como em `.specs/features/registrar-e-continuar/captures/3-registro-salvo.png`
4. WHILE o Cronômetro segue rodando depois de um Registro parcial, `/api/cronometro` SHALL responder `{"rodando": true}`
5. IF o Usuário fecha o formulário aberto por "Registrar e continuar" sem salvar THEN o sistema SHALL manter o tempo não registrado para o próximo Registro
   - aberto aos 15 min, cancelado, aberto de novo aos 20 min → 20 min
6. IF um Registro chega com `desde` diferente do tempo registrado do Cronômetro (outro formulário salvou antes: dois cliques, outro aparelho, Registrar e continuar e depois Parar) THEN o sistema SHALL recusar com "Este tempo já foi registrado. Atualizamos o cronômetro." e não gravar nada
   - formulário A aberto aos 15:00 e B (Parar) aos 20:00, ambos com `desde` 0; A salva → 15 min; B salva → recusado; segundo clique no mesmo formulário → recusado
7. IF o `ate` recebido é maior que o tempo estudado agora ou não é maior que `desde` THEN o sistema SHALL recusar com a mesma mensagem e não gravar nada
   - `ate` 10 s além do tempo atual → recusado; `ate` igual a `desde` → recusado; `ate` igual ao tempo atual → aceito
8. IF a gravação do Registro falha na validação (ex.: duração 0) THEN o sistema SHALL manter o tempo registrado do Cronômetro como estava
9. WHEN o Usuário para um Cronômetro que já teve Registros parciais THEN o sistema SHALL sugerir só o tempo ainda não registrado e, ao salvar, apagar o Cronômetro
   - 50 min estudados, 15 + 17 registrados, Parar aos 50:00 → 18 min
10. WHILE o Cronômetro tem tempo registrado, o cartão SHALL mostrar "<N> min registrados" sob o nome da Matéria
11. WHEN o formulário vem do Cronômetro (Registrar e continuar ou Parar) THEN o Usuário SHALL poder escolher qualquer Matéria de um Ciclo ativo, com a Matéria do Cronômetro pré-escolhida
12. WHEN um Registro parcial é salvo com o Tópico da Revisão do Cronômetro THEN o Cronômetro SHALL deixar de levar esse Tópico, e o próximo formulário abre sem Tópico pré-escolhido
13. IF o tempo ainda não registrado é menor que 1 minuto THEN "Registrar e continuar" SHALL ficar desabilitado
14. IF o Usuário para um Cronômetro em que o tempo ainda não registrado é menor que 1 minuto e já houve Registro parcial THEN o sistema SHALL apagar o Cronômetro sem abrir o formulário e mostrar "Cronômetro parado. Todo o tempo já estava registrado."; por "Parar e descansar", SHALL também começar o Descanso escolhido
16. WHEN Registros parciais são salvos com a duração sugerida THEN a soma deles com o Registro do Parar SHALL ficar a menos de 1 minuto do tempo estudado total
   - trechos fechados em 15:20, 32:40 e Parar em 50:00 → 15 + 18 + 17 = 50 min (arredondados um a um seriam 15 + 17 + 17 = 49)
17. WHILE o Usuário tem um Cronômetro com 1 minuto ou mais não registrado, WHEN ele usa qualquer outro botão "Registrar" ("+ Registrar" da Próxima etapa, Registrar da Etapa, "Registrar estudo" da Hoje, "+" do celular, Registrar da Revisão) THEN o sistema SHALL abrir o registro como "Registrar e continuar": duração do trecho, Matéria do botão clicado (sem Matéria, a do Cronômetro) e o Tópico da Revisão quando vem dela; o Pomodoro continua
   - Pomodoro em Fundamentos aos 15 min, "+ Registrar" de Direito do Trabalho → 15 min, Matéria Direito do Trabalho; sem Cronômetro → registro manual de 1h como hoje; Cronômetro com 30 s não registrados → registro manual como hoje
15. WHEN a Meta do pomodoro é atingida depois de Registros parciais THEN o sistema SHALL tocar o som e avisar como hoje, contando o tempo estudado total

## Out of scope

| Excluded | Why |
| --- | --- |
| Guardar o Cronômetro no backup | o backup não guarda o Cronômetro hoje e a importação é recusada com Cronômetro ativo (AD-036) |
| "Registrar e continuar" na faixa do celular e na Sidebar recolhida | a faixa só tem Parar e a Sidebar recolhida só o tempo; o botão fica nos cartões com espaço (cartão e grande) |
| Lista dos Registros feitos dentro do Pomodoro | o pedido não pede; os Registros aparecem na lista de Registros como hoje |
| Trocar a Matéria que o cartão do Cronômetro mostra | ver Assumptions |

## Assumptions

| Assumption | Chosen default | Rationale | Confirmed? |
| --- | --- | --- | --- |
| Se o Usuário diminui ou aumenta a duração sugerida no formulário | o Registro grava a duração digitada e a marca avança pelos minutos sugeridos, como se o Usuário não tivesse mexido; nada do que ele mudou sobra ou falta para o próximo | simples e previsível: cada trecho do relógio vira um Registro; a sobra exigiria saber se o Usuário corrigiu erro de cronômetro ou só não estudou | y |
| A Matéria que o cartão mostra depois de um Registro parcial | continua a do início; ela só pré-escolhe a Matéria do próximo formulário | o app não sabe o que o Usuário estuda em seguida até ele registrar | y |
| Nome e lugar da ação | botão secundário "Registrar e continuar" em linha inteira abaixo de Pausar/Parar, nos cartões da Sidebar e da Hoje | sem frame no Figma; segue os botões do cartão | y |
| O formulário vindo do Cronômetro deixa escolher a Matéria (também no Parar) | sim, com a do Cronômetro pré-escolhida (critério 11) | é o caso do pedido: "vá para outra matéria agora" | y |
| Mostrar o tempo registrado no cartão | "<N> min registrados" (critério 10) | o Usuário sabe quanto o próximo Registro vai receber | y |
| Parar sem tempo a registrar | apaga o Cronômetro sem formulário (critério 14) | um Registro vazio não tem o que gravar | y |

**Open questions:** none - all resolved or logged above.

## Answers

- Q1 Duração alterada no formulário: "Trecho fecha inteiro (Recommended) — O Registro grava o que você digitou, e o próximo trecho começa onde o relógio estava ao abrir. Ex.: sugeriu 15, você pôs 10: os 5 min não vão para o próximo Registro." - Assumptions, critério 16
- Q2 Matéria no formulário do Cronômetro: "Escolhe; cartão mantém (Recommended) — Qualquer Matéria de Ciclo ativo, com a do Cronômetro pré-escolhida. O cartão continua mostrando a Matéria do início, que só serve de sugestão." - critério 11, Assumptions
- Q3 Cartão: "Botão + "N min registrados" (Recommended) — Botão secundário "Registrar e continuar" em linha inteira abaixo de Pausar/Parar, no cartão da Sidebar e no da Hoje; a linha "15 min registrados" aparece sob a Matéria depois do primeiro Registro. A faixa do celular continua só com Parar." - critérios 1, 10, Out of scope
- Q5 Parar sem tempo a registrar: "Encerra sem formulário (Recommended) — O Cronômetro some, aparece o aviso "Cronômetro parado. Todo o tempo já estava registrado." e, se foi Parar e descansar, o Descanso começa normalmente." - critério 14, Assumptions
- Q6 Botões Registrar com Cronômetro existente: "Viram Registrar e continuar (Recommended) — Com Cronômetro existente, todos abrem o registro com o tempo desde o último registro e a Matéria (e o Tópico, nas Revisões) do botão clicado; o Pomodoro continua. Sem Cronômetro, seguem manuais como hoje." - criteria 17
- Q4 Must never: "Essa lista (Recommended) — Cada item tem um mecanismo e um teste no plano." - criteria 3, 4, 5, 6, 7, 8, 14, 16

## Differences from the source

None - o produto segue a seção "Registrar e continuar (validação)" do Figma.

## Sources

- GitHub issue #52 (`GuilhermeLuan/estudo-livre`) - binding - o comportamento pedido: registrar sem parar, o Pomodoro global
- Figma "Estudo Livre — BoardUI", seção "Registrar e continuar (validação)" (https://www.figma.com/design/ig7Pq2uPxPWjeWuCKmTuBW?node-id=46-2771), criada em 2026-12-14 a pedido do Usuário para visualizar o plano - binding depois de aprovada - cartão com o botão, registro aberto, aviso salvo, cartão grande no celular. Só o que diz respeito ao Cronômetro, ao modal e ao Aviso vale: o resto das telas (Ciclos, Revisões, indicadores) são dados de exemplo dos frames antigos; no frame 2 o cartão atrás do modal é o antigo, e no 4 o Cronômetro é Livre - os dois foram reaproveitados, não são o produto
- ![1 · Pomodoro rodando](captures/1-cartao-rodando.png) - binding - cartão da Sidebar com "Registrar e continuar" (1440×960)
- ![2 · Registro aberto](captures/2-registro-aberto.png) - binding - modal com "Tempo desde o último registro · o cronômetro continua" e Matéria escolhível (1440×960)
- ![3 · Registro salvo](captures/3-registro-salvo.png) - binding - Aviso "…O cronômetro continua." e "15 min registrados" (1440×960)
- ![4 · Celular](captures/4-celular.png) - binding - cartão grande da Hoje com o botão (390×844)
