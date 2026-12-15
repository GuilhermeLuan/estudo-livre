verified_sha: 016380633f55997c47e0885caa9fd1fabc0dd0f7
fix_pass_sha: f2bed5da73564a29b538b81dabfeae986fd6bb77

# Review: Registrar e continuar

**Verdict: passes, with one Medium finding.** The request works end to end. A Registro takes the time since the last Registro and the Pomodoro keeps running. The Meta count, `rodando_desde` and `/api/cronometro` (`{"rodando":true}`) stay as they were. Parar suggests only what is left. Every "Registrar" button, including "+ Registrar" on the Próxima etapa card, opens as "Registrar e continuar". On the user's follow-up question: yes, that button does what was expected (probe C below). One confirmed defect: a form left open from a discarded Cronômetro takes time from the new one. The capture tables show only visual differences that predate this change (the Aviso, the form's Data and Duração fields, the modal width, the trash icon).

How it was checked: I read the diff 219ea2c..HEAD against issue #52, the plan's criteria and Must never rows, and each reply in `## Answers`. I copied the database into a throwaway database `revisao` in container `estudo-rc-pg` (pg_dump to psql) and ran my own `next start -p 3201` against it. I drove that app with Playwright at 1440×960 and 390×844. To reach each state, I wrote the `cronometro` row straight into the copy. Afterwards I stopped the app and dropped the database. The live app and its data were not touched. `npx vitest run`: 30 files and 434 tests pass. The scripts and screenshots are in the session scratchpad: `.../scratchpad/rev/ui.mjs`, `ui2.mjs` and `ui3.mjs`.

## Probes

| # | Input (throwaway DB, app on :3201) | Returned |
| --- | --- | --- |
| A | Pomodoro 50 in Fundamentos running for 15:20, "Registrar e continuar", Salvar | Modal "Tempo desde o último registro · o cronômetro continua", 0h15; Registro 15 min; row `acumulado 0, rodando, registrado 900, meta 50`; Aviso "Estudo registrado em Fundamentos de Programação. O cronômetro continua."; `/api/cronometro` → `{"rodando":true}` |
| C | Pomodoro in Orientação a Objetos at 15:20; "+ Registrar" on the Próxima etapa card (Fundamentos), Salvar | Modal in continuar mode, Matéria Fundamentos, 0h15; Registro 15 min in Fundamentos; Cronômetro still in OO, running, registrado 900; the same Aviso |
| C2 | registrado 900, studied 32:40, "Registrar e continuar", then Cancelar | 0h18 suggested; after Cancelar the row still has registrado 900 |
| D | Pomodoro at 50:00 paused, registrado 3000; "Parar e descansar" | No modal; Cronômetro row deleted; Aviso "Cronômetro parado. Todo o tempo já estava registrado."; Descanso region shown |
| E | Cronômetro paused at 0 s, no partial Registros; Parar, Salvar the 1 min it suggests | Refused with "Este tempo já foi registrado. Atualizamos o cronômetro."; the Cronômetro stays (spec criterion 7 refuses `ate = desde`, see Notes) |
| F | "Registrar e continuar" opened on a Pomodoro in OO at 15:20 (desde 0, ate 920). With the modal still open, the copy DB stands in for another device: that Cronômetro deleted, a new Pomodoro in Fundamentos inserted, running for 16 min, registrado 0. Then Salvar | **Accepted**: Registro of 15 min saved; the **new** Cronômetro now has `registrado_segundos = 900` |

## Findings

1. **A stale form takes time from a different Cronômetro (Medium, probe F).** `registrarEstudo` checks only `registrado = desde` and `ate <= tempo agora`. It does not check that the row is still the Cronômetro the form was opened on. So a form opened before Descartar (on another device or tab) and saved after a new Cronômetro has run long enough is accepted. The new Cronômetro's marker moves forward by time that was never registered from it. In probe F, the first 15 min of the new Pomodoro can no longer be registered, and the Registro of the discarded one is kept. That is time studied lost from the new Pomodoro, which Must never rows 1 and 2 are meant to prevent. Possible fix: send the Cronômetro's identity, for example its start instant or a version, in the form and compare it under the same `FOR UPDATE`. (`src/casos-de-uso/estudo.ts:117-133`)
2. Capture rows marked `differs` (tables below). None of them come from this change: the Aviso, the form fields and the trash button are older code that this diff does not touch.
   - 1-cartao-rodando: trash "Descartar cronômetro" icon in the card header.
   - 2-registro-aberto: modal width 640 px against 580 px; "Data" is a date-only field and "Duração" is split into "Horas" and "Minutos", where the capture has one "Data · hora" and one "Duração 0h 15min".
   - 3-registro-salvo: Aviso at top-center with no check icon, where the capture has it at bottom-center with a blue check; trash icon in the card.
   - 4-celular: trash icon in the card; the space between the Matéria line and "15 min registrados" is tighter (about 19 px between lines, against about 30 px).

## Capture 1 · 1-cartao-rodando (1440×960, Pomodoro 50 at 15:20, nothing registered)

| Thing drawn | Result | Running screen |
| --- | --- | --- |
| Card in the Sidebar bottom block, `rounded-3xl`, border, white surface | same | |
| Timer icon + "Pomodoro" label | same | |
| Chip "Rodando" lime | same | |
| No other control in the header | differs | trash IconButton "Descartar cronômetro" next to the Chip (existing feature) |
| "34:40" countdown, large type | same | "34:38" (seconds later) |
| "restantes" caption, tertiary | same | |
| "Fundamentos de Programação · T…" truncated on one line | same | truncated with an ellipsis |
| ProgressTrack sm, accent fill at about 30% | same | |
| "15 de 50 min" caption | same | |
| Row of two: secondary "Pausar" (pause icon), primary "Parar" (stop icon), small | same | |
| Full-width secondary "+ Registrar e continuar" below, small, enabled | same | |
| Gap of about 8 px between rows, card padding about 12 px | same | |
| Card fits the Sidebar without scrolling | same | card sits lower because the Sidebar holds different data (fewer Ciclos); example data, not counted |
| Page header "Iniciar pomodoro · 50 min", rest of the Hoje page | n/a | example data, per the plan's Sources |

## Capture 2 · 2-registro-aberto (1440×960, modal opened by Registrar e continuar)

| Thing drawn | Result | Running screen |
| --- | --- | --- |
| Overlay dims the page | same | |
| Modal title "Registrar estudo" | same | |
| Timer icon + "Tempo desde o último registro · o cronômetro continua" | same | |
| Close X button top right | same | |
| Modal width about 580 px, top at about 67 px | differs | about 640 px wide, top at about 88 px (existing modal) |
| "Matéria" Select, enabled, "Fundamentos de Programação · TI" | same | |
| "Conteúdo" SegmentedControl Tópico / Conteúdo livre / Sem conteúdo | same | Tópico disabled: the test Matéria has no Tópicos (data) |
| Tópico Select "Jornada de trabalho…" | n/a | no Tópicos in the data; the "Conteúdo livre" input shows instead |
| "Data" one field "14/12/2026 · 10:15" | differs | date-only field "12/14/2026" (existing form) |
| "Duração" one field "0h 15min" | differs | two fields "Horas 0" and "Minutos 15" (existing form); the value matches |
| "Tipo de estudo" 5 segments | same | "Teoria" is selected; Exercícios in the capture was the user's choice |
| Questões / Acertos / Acerto tile | same | empty (no data typed) |
| Nota da revisão + "Sugerida: Bom" + help line | n/a | appears only with a Tópico and Questões |
| Anotação textarea | same | |
| Footer: "Próxima revisão estimada" + Cancelar + primary "Salvar registro" with check | same | the estimate is absent because no Tópico is chosen |
| Sidebar card behind the modal | n/a | the plan's Sources say the card behind the modal in frame 2 is the old one |

## Capture 3 · 3-registro-salvo (1440×960, after Salvar)

| Thing drawn | Result | Running screen |
| --- | --- | --- |
| Aviso text "Estudo registrado em Fundamentos de Programação. O cronômetro continua." | same | |
| Aviso at bottom-center with a blue check icon | differs | top-center, no icon (existing `Aviso` component) |
| Card: "Pomodoro", "Rodando", countdown, "restantes" | same | trash icon also present (see capture 1) |
| "15 min registrados" caption under the Matéria, tertiary | same | |
| Progress "15 de 50 min" | same | |
| Pausar / Parar | same | |
| "Registrar e continuar" enabled with 30 s unregistered | differs (approved) | disabled; criterion 13 disables it under 1 min |

## Capture 4 · 4-celular (390×844, Hoje, Livre at 42:18, 15 min registrados)

| Thing drawn | Result | Running screen |
| --- | --- | --- |
| iOS status bar | n/a | device chrome |
| Header: logo, "Hoje", avatar | same | |
| Date line | same | |
| Big card: timer icon + "Cronômetro", Chip "Rodando" | same | |
| No other control in the header | differs | trash icon |
| "00:42:18" in large type | same | |
| "Fundamentos de Programação · TI" | same | |
| "15 min registrados" about 30 px below the Matéria | differs | about 19 px below (tighter spacing) |
| Row "Pausar" (secondary) / "Parar e registrar" (primary), medium | same | |
| Full-width "+ Registrar e continuar", medium, enabled | same | |
| Stat tiles Hoje / Revisões / Acerto | n/a | "Questões" in the third tile: example data, not part of this change |
| Próximas etapas list, tab bar with the central "+" | same | |
| Everything down to the first etapa fits the viewport | same | |

## Request and replies, sentence by sentence

- Issue: "registro … recebe 15 min … Pomodoro continua rodando". Holds (probe A).
- Issue: "Aos 32 min … 17 min; ao parar … 18 min". Holds: 15 + 17 + 18 = 50 when the Registros close exactly at 15:00 and 32:00. Criterion 16 holds as well (15 + 18 + 17 = 50).
- Issue: "cancelar o formulário, nada muda". Holds (C2).
- Issue: "não abre registro vazio". Holds (D).
- Issue: "mais de um aparelho: o tempo já registrado fica no servidor". Holds (`registrado_segundos`). Finding 1 is a hole on this path.
- Issue: "Extensão continua bloqueando". Holds (`/api/cronometro` in A).
- Issue: "O Descanso só é oferecido ao parar". Holds: the continuar path never starts a Descanso.
- Q1 "O Registro grava o que você digitou … os 5 min não vão para o próximo Registro". Holds: the marker moves by the suggested minutes. The clause "o próximo trecho começa onde o relógio estava ao abrir" is met only to within ±30 s, because criterion 16 moves the marker to `desde + round × 60` (see Notes).
- Q2 "qualquer Matéria de Ciclo ativo, com a do Cronômetro pré-escolhida; o cartão continua mostrando a Matéria do início". Holds (C: the card stays on OO).
- Q3 "botão secundário em linha inteira abaixo de Pausar/Parar, Sidebar e Hoje; 'N min registrados' depois do primeiro Registro; faixa só com Parar". Holds; the `faixa` and `mini` variants return before the button.
- Q5 "O Cronômetro some, aviso …, e se foi Parar e descansar o Descanso começa". Holds (D).
- Q6 "todos abrem o registro com o tempo desde o último registro e a Matéria (e o Tópico, nas Revisões) do botão clicado; Sem Cronômetro, seguem manuais". Holds: every caller goes through `abrirRegistro`; with under 1 min unregistered it falls back to the manual form, as criterion 17 approves.
- User follow-up "Se eu clicar nesse registrar ele vai seguir o comportamento esperado?". Yes (C).

## Notes

- Probe E: Parar at exactly 0 s with no partial Registros suggests 1 min, then refuses Salvar with "Este tempo já foi registrado…", which reads as false; before this change it saved. Criterion 7 approves refusing `ate = desde`, and it only happens with under 0.5 s on the clock.
- The criterion 16 marker can run ahead of the clock: registering at 32:40 sets registrado to 33:00, and the card shows "33 min registrados" while the clock reads 32:40. This is approved, but it departs from Q1's literal "onde o relógio estava ao abrir" by up to 30 s.
- Criterion 12 says the Tópico is cleared when the partial Registro "é salvo com o Tópico". The code sets `topicoId: null` on every partial Registro, so registering another Matéria in the middle drops the Revisão Tópico the Pomodoro was started from (`estudo.ts:131`).
- When a partial Registro closes a Volta, the Aviso is "Volta N fechada…" with no "O cronômetro continua." (`acoes-estudo.ts:20`).
- Deleting or editing a partial Registro does not give its time back to the running Cronômetro; the time stays counted as registered.
- `abrirRegistro` falls back to the manual form on any error from `continuar()`, not only on "under 1 min". For example, a Cronômetro deleted on another device opens a manual 1 h form. This is harmless.
- The race between Parar on one device and Registrar e continuar on another is guarded correctly: `FOR UPDATE` re-reads the row, so the second form is refused.
- `npx vitest run`: 434/434 pass.
