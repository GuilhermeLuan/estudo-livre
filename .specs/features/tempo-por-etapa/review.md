verified_sha: a15a1ffcb65d86f9842cb1d2b7aba0eb584e87cf

**Verdict: pass.** The table shows the time left in each Etapa as the four answers ask, on desktop and on the phone. No probe confirmed wrong behavior, and no unapproved difference from the capture was found.

How it was checked: the running app (<ip-da-tailnet>:3100, only read) at 2780x1650 and 390x844. The capture's state (25 Etapas, 16 Matérias, 1h39 studied) was built in a throwaway copy of the database (own Postgres container, same production build on 127.0.0.1:3198), since stopped and removed.

## Request and answers

| Clause | Built | Result |
|---|---|---|
| Hours left per Etapa, on each row | 25 of 25 rows; they add up to 28h21, the same as "Faltam 28h21" at the top | met |
| New column "Faltam" between the percentage and Situação, only the time | Header "Faltam"; "0h21" on row 1. The word in the cell is only for screen readers | met |
| Etapa 1: 2h00, bar 83%, 0h21, Próxima etapa | Exactly that | met |
| Matéria loses about 76px | 64px column + 12px gap = 76px; Matéria is now 406px | met |
| Concluded Etapa shows "—" | Língua Portuguesa at 100% shows "—" on desktop and phone | met |
| Phone: "Faltam 0h21" to the right of the bar | Shown there, in the caption size | met |
| Phone: same row height, bar a little shorter | 65px rows with the text and with the bar alone (last row 64 and 64); bar goes from 208 to 123px at 390px wide | met |

## Capture inventory

The capture exists (5560x3300, 2x, so 2780x1650). Positions are CSS px. The running screen sits about 3px higher and its sidebar about 2px further right; taken as how the capture was cropped, since no file of the shell or sidebar changed.

| Drawn in the capture | Mark | Running screen |
|---|---|---|
| Sidebar: logo, name, 4 links with icons, "Ciclos" and +, active Ciclo in blue, second Ciclo, Arquivados 3, Configurações | same | |
| Sidebar toggle with a blue ring | same | No ring: keyboard focus in the capture, not a style |
| Account card: avatar, name, e-mail, Admin chip | same | Test account's name and e-mail (data) |
| Breadcrumb, title, "Renomear", "25 etapas · 16 matérias · 30h00 por volta" | same | |
| Buttons Editar ciclo, Reiniciar volta, Arquivar, Adicionar etapa (icons, colours, right aligned) | same | |
| Tabs, Etapas underlined in blue | same | |
| Volta card: Volta 1, Primeira volta, 6% · 1h39 de 30h00, bar, Faltam 28h21, Horas extras 0h00 | same | |
| Table: position, 1100px width, rounded corners, border, surface | same | |
| Header texts #, Matéria, Situação: text, colour, position | same | |
| Header texts Carga, Progresso na volta | differs (approved) | Same text and style, 76px to the left |
| No column between percentage and Situação | differs (approved) | "Faltam" column |
| Row height 57px, spacing, separators | same | 57px |
| Row 1 blue highlight | same | |
| Drag handle, position badge, ⋮ menu | same | |
| Matéria names, rows 1 to 22 | same | Whole, not cut |
| Matéria name, row 23 "Maria da Penha, Políticas para Mulheres e Primeiros Socorros" | differs (approved) | Cut: "...Primeiros Socor…"; follows from the 76px the answer accepts |
| Carga values, left aligned, grey | differs (approved) | Same values and style, 76px to the left |
| Progress bar 200x4, blue fill at 83%, percentage in grey | differs (approved) | Same size, colour and values, 76px to the left |
| Situação chips: blue Próxima etapa, neutral Não iniciada | same | |
| Matérias card: 16 names, etapas and hours, topic counts and bars | same | |
| Faixas de acerto card: Editar, 4 bands with colours, Mínimo de questões 5 | same | |
| What fits: 23 whole rows and the top of row 24 | same | |

## Findings

None. No probe confirmed a problem, and every `differs` row is approved by the answers.

Probe run (a bounds suspicion that the time is misstated near 100% or with extra hours), in the throwaway copy:
- 119 of 120 min: "0h01", not "—".
- 60 of 60 min: "—". 90 min in a Matéria with two 1h Etapas: the first shows "—".
- Carga of 10,000h, the maximum: "10000h00"; on the phone it fits beside the bar.

## Notes

- Row 23's name loses its last letters at the capture's size, where it used to fit whole.
- From 1024 to 1680px wide (sidebar open) the table already used the narrow row, so there the user sees "Faltam 0h21" beside the bar, not the column. That breakpoint predates this work.
- At 320px wide the bar shrinks to 53px; nothing overflows the page.
- "10000h00" slightly exceeds its 64px column without being cut; the Carga column already did the same.
- An Etapa of over 200 min with 1 min left would read "100%" with a green bar and "0h01"; the percentage rounding predates this work and the time is the right one. From reading, not probed.
- Undo (editing or deleting a Registro, Reiniciar volta) was read, not exercised: the time is computed from the same minutes as the bar and nothing new is stored.
- The archived Ciclo uses the same row; read, not opened.
- The Figma frame has no "Faltam" column; the design system document and AD-052 were updated in the commit. The project says Figma wins when they differ, so the frame needs the column too.
