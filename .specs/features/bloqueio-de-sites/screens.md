# Bloqueio de sites screens

**Verifier**: independent sub-agent (author != verifier)
**Round**: 2
**HEAD**: f29b5e4

Round 2: all four pictures re-saved at f29b5e4. No row differed in round 1; every `same` row was
re-checked against the new pictures and none is broken (no `differs - regression`). The pictures
are still 1440x960 and the text is the same size, so none was resized.

| Screen | Compared with | Verdict | Finding |
| --- | --- | --- | --- |
| `captures/1-pagina-de-bloqueio.running.png` | `captures/1-pagina-de-bloqueio.png` | matches | 0 rows differ |
| `captures/2-pagina-de-bloqueio-dark.running.png` | `captures/2-pagina-de-bloqueio-dark.png` | matches | 0 rows differ |
| `captures/3-opcoes-bloqueando.running.png` | `captures/3-opcoes-bloqueando.png` | matches | 0 rows differ |
| `captures/4-opcoes-sem-sessao.running.png` | `captures/4-opcoes-sem-sessao.png` | matches | 0 rows differ |

All pictures are 1440x960, the captures' size. Card text in each picture reads at the same size as
in the capture, so none was resized.

### `captures/1-pagina-de-bloqueio.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| page: flat light ground (Claro suave), one card centered horizontally, slightly above vertical center | same | note: ground shade a touch lighter |
| card: rounded corners, hairline border, lighter surface than the ground, ~420px wide | same | note: card ~4px taller |
| card icon: blue rounded-square tile with a white stopwatch, top-left of the card | same | |
| title `Bloqueado enquanto o Cronômetro roda`, wrapping to `roda` on a second line, under the icon | same | note: title weight slightly heavier |
| body `instagram.com volta a abrir quando você pausar, parar ou descartar o Cronômetro.` in secondary text, two lines, under the title | same | |
| `Abrir o Estudo Livre` button: filled blue, full card width, centered white label, under the body | same | note: label weight heavier (semibold vs medium) |
| footer `Extensão de bloqueio · Estudo Livre`, tertiary text, centered under the card, outside it | same | note: footer type slightly smaller |

### `captures/2-pagina-de-bloqueio-dark.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| page: flat dark ground, one card centered horizontally, slightly above vertical center | same | note: ground a touch darker |
| card: rounded corners, dark-gray surface lighter than the ground, no visible light border, ~420px wide | same | note: card ~4px taller |
| card icon: blue rounded-square tile with a white stopwatch, top-left of the card | same | |
| title `Bloqueado enquanto o Cronômetro roda`, white, wrapping to `roda` on a second line | same | note: title weight slightly heavier |
| body `instagram.com volta a abrir quando você pausar, parar ou descartar o Cronômetro.` in muted gray, two lines | same | |
| `Abrir o Estudo Livre` button: filled blue, full card width, centered white label | same | note: label weight heavier |
| footer `Extensão de bloqueio · Estudo Livre`, muted gray, centered under the card, outside it | same | note: footer type slightly smaller |

### `captures/3-opcoes-bloqueando.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| page: flat light ground, one card ~520px wide centered horizontally near the top | same | note: ground shade a touch lighter |
| card: rounded corners, hairline border, lighter surface | same | |
| card icon: blue rounded-square tile with a white stopwatch, top-left | same | |
| title `Extensão de bloqueio` under the icon | same | |
| description `Bloqueia os sites abaixo enquanto o Cronômetro do Estudo Livre está rodando.`, secondary text, two lines | same | |
| status row: green Chip `Bloqueando` on the left, text `Cronômetro rodando: os sites abaixo estão bloqueados.` beside it on the right, wrapping to two lines | same | note: chip label slightly smaller |
| label `Endereço do Estudo Livre` | same | |
| address field, full width, rounded, value `http://100.87.56.61:3100` | same | draws `:3110` - sample data (test server instance), not copy |
| `Salvar endereço` outlined button, under the field, left-aligned | same | |
| `Sites bloqueados` label on the left, `Importar distratores comuns` outlined button on the right, same row | same | note: label is vertically centered on the button instead of top-aligned |
| hint `Cada site bloqueia também os subdomínios. Mudanças valem na hora.`, secondary text, two lines, under that row | same | |
| site list: `instagram.com`, `reddit.com`, `x.com`, `twitter.com`, one per row, in that order | same | |
| each site row: `× Remover` button, light-blue tinted fill, blue label and icon, right-aligned | same | note: label weight slightly heavier |
| add row: text field showing `exemplo.com` on the left, outlined `+ Adicionar` button on the right | same | note: `exemplo.com` drawn in placeholder gray instead of primary text color |
| footer `Extensão de bloqueio · Estudo Livre`, centered under the card, outside it | same | note: footer type slightly smaller |

### `captures/4-opcoes-sem-sessao.running.png`

| Element | Result | Picture draws |
| --- | --- | --- |
| page: flat light ground, one card ~520px wide centered horizontally near the top | same | note: ground shade a touch lighter |
| card: rounded corners, hairline border, lighter surface | same | |
| card icon: blue rounded-square tile with a white stopwatch, top-left | same | |
| title `Extensão de bloqueio` under the icon | same | |
| description `Bloqueia os sites abaixo enquanto o Cronômetro do Estudo Livre está rodando.`, secondary text, two lines | same | |
| status row: pink/red Chip `Entre no Estudo Livre` on the left, text `Sem sessão no Estudo Livre: os sites ficam liberados até você entrar.` beside it, two lines | same | note: chip label slightly smaller |
| label `Endereço do Estudo Livre` | same | |
| address field, full width, rounded, value `http://100.87.56.61:3100` | same | draws `:3110` - sample data (test server instance), not copy |
| `Salvar endereço` outlined button, under the field, left-aligned | same | |
| `Sites bloqueados` label on the left, `Importar distratores comuns` outlined button on the right, same row | same | note: label is vertically centered on the button instead of top-aligned |
| hint `Cada site bloqueia também os subdomínios. Mudanças valem na hora.`, secondary text, two lines | same | |
| site list: `instagram.com`, `reddit.com`, `x.com`, `twitter.com`, one per row, in that order | same | |
| each site row: `× Remover` button, light-blue tinted fill, blue label and icon, right-aligned | same | note: label weight slightly heavier |
| add row: text field showing `exemplo.com` on the left, outlined `+ Adicionar` button on the right | same | note: `exemplo.com` drawn in placeholder gray instead of primary text color |
| footer `Extensão de bloqueio · Estudo Livre`, centered under the card, outside it | same | note: footer type slightly smaller |
