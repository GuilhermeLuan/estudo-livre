# Design System

Referência visual: o arquivo Figma **Estudo Livre — BoardUI** (`ig7Pq2uPxPWjeWuCKmTuBW`). Quando o Figma e este documento divergirem, o Figma vence e o documento é corrigido no mesmo PR.

O app usa o **BoardUI** como código-fonte do repositório: tokens e tipografia em `src/styles/`, componentes em `src/components/`, mesclagem de classes com `cx()` de `src/utils/cx.ts`. As regras de uso (tokens semânticos, tipografia composta, ícones Remix) estão no bloco BoardUI do `AGENTS.md`.

## Princípios

- Interface calma e densa de informação: cartões arredondados sobre um fundo neutro, uma única cor de ação (azul).
- Só tokens semânticos. Nada de hex, de paleta crua (`text-gray-500`) nem de `dark:` com cor literal: o escuro vem da troca dos tokens pela classe `dark`.
- Textos em pt-BR, com o vocabulário do `CONTEXT.md`. Sentence case.
- Toda ação nomeia o que faz ("Salvar registro", não "Enviar"), e o aviso depois dela usa o mesmo verbo.

## Tema

Dois temas, escolhidos pelo sistema operacional na primeira visita e trocáveis à mão (Claro, Escuro, Sistema). A classe `dark` no `<html>` é decidida por um script no `<head>`, antes da primeira pintura. A escolha manual fica no `localStorage` do aparelho, chave `tema`, com `"claro"` ou `"escuro"`; sem a chave, o app segue `prefers-color-scheme`, inclusive quando o sistema muda com a página aberta. O `theme-color` do PWA acompanha o fundo do tema ativo.

## Tokens

O modo claro é o **Claro suave** do Figma (o "Light" original do BoardUI não é usado).

| Token | Claro suave | Escuro |
| --- | --- | --- |
| `background-full` (fundo da página) | `#ebebe8` | `#121212` |
| `background-secondary-default` (cartões, Sidebar) | `#e2e2df` | `neutral-900` |
| `background-primary-default` (cartão interno, botão secundário) | `#f5f5f3` | `neutral-800` |
| `background-tertiary-default` | `#d9d9d6` | `neutral-800` |
| `segmented-control-background` (trilho do Segmented) | `background-tertiary-default` | `neutral-925` |
| `dropdown-item-hover-background` (item de menu e de Select) | `background-primary-hover` (`#e2e2df`) | `neutral-700` a 60% |
| `text-primary` | `#1c1c1b` | `neutral-50` |
| `text-secondary` | `neutral-600` | `neutral-400` |
| `text-tertiary`, `text-placeholder` | `#636360` | `#8f8f8f` |
| `text-link` (links e aba selecionada) | `accent-700` | `accent-400` |
| `text-error-primary` | `red-700` | `red-400` |
| `foreground-icon-secondary` / `-tertiary` | `#636360` / `#7a7a77` | `neutral-400` / `neutral-500` |
| `border-button-default`, `separator-border`, `border-table` | `#dcdcd8` | `neutral-700` |
| `barra-passada` (semanas já fechadas em Estatísticas) | `accent-300` | `accent-800` |
| ação (`bg-button-primary`, `accent-500`) | azul BoardUI | azul BoardUI |
| gráficos | `chart-1` a `chart-9` | idem |
| `sequencia/nivel-0` (sem estudo) | `#d2d2cf` | `neutral-800` (`#262626`) |
| `sequencia/nivel-1` (até 59 min) | `#c6d7f2` | `#1f3555` |
| `sequencia/nivel-2` (1h a 1h59) | `#94baf0` | `#2b5591` |
| `sequencia/nivel-3` (2h a 2h59) | `#5d9af7` | `#4c86dc` |
| `sequencia/nivel-4` (3h ou mais) | `#2b7fff` | `#7eb8ff` |

Contraste mínimo sobre `full`, `primary` e `secondary`, nos dois temas: 4,5:1 para `text-secondary`, `text-tertiary`, `text-placeholder`, `text-link` e `text-error-primary`, 3:1 para os ícones. Por isso os valores acima são mais escuros (no claro) e mais claros (no escuro) que as variáveis do Figma, que ainda não foram atualizadas. O texto de botão desabilitado usa `button-primary-disabled-foreground`, não `text-tertiary`, para continuar parecendo desabilitado.

Tokens de estado (`status-*` nos Chips, `state-success-*`) vêm do BoardUI. Os valores completos estão em `src/styles/theme.css`; o bloco `:root` guarda o Claro suave e `.dark` o Escuro.

## Tipografia

Inter (`next/font/google`, variável `--font-inter`). Só as classes compostas de `src/styles/typography.css`, que fixam tamanho, peso, entrelinha e espaçamento juntos: `text-title-1-medium` (título da tela), `text-title-2-medium`, `text-title-3-medium` (título de cartão), `text-headline-medium`, `text-body-regular`/`-medium`/`-semibold` (texto corrente), `text-caption-1-regular` (apoio) e `text-caption-2-regular` (rótulos de gráfico). Números que mudam usam `tabular-nums`.

## Forma e espaço

Cartões e painéis em `rounded-3xl`; campos e linhas de menu em `rounded-xl`; chips em `rounded-md`; avatar e barras em `rounded-full`. Espaçamento na escala do Tailwind (`gap-3`, `p-4`).

## Layout

Um único ponto de quebra: **1024px**.

- **A partir de 1024px**: Sidebar flutuante de 260px à esquerda (recolhível para uma faixa de ícones de 72px pelo botão ao lado da marca; a escolha fica no cookie `sidebar`) e conteúdo centralizado no espaço ao lado, com no máximo 1160px (1440px a partir de 1920px, para telas 4K não ficarem com metade vazia).
- **Abaixo de 1024px**: Sidebar oculta; cabeçalho com a marca, o título e o avatar (menu com Ciclos, Novo ciclo, Arquivados, Backup, Usuários, tema e Sair); barra de abas inferior com Hoje, o botão central "+" e Estatísticas. Os cartões das telas empilham em uma coluna. O título da rota fica no cabeçalho, e o `h1` das telas que o repetem usa `max-lg:sr-only`.
- **Exceção, a Hoje a partir de 1280px**: só então "Ciclos ativos" e o cartão "Revisões de hoje" (420px) ficam lado a lado. Entre 1024px e 1280px a coluna dos ciclos ficaria estreita demais, e "Revisões de hoje" desce para baixo deles. No cartão do Ciclo, quando o nome da Próxima etapa e os botões "Registrar" e "Iniciar" não cabem na mesma linha, os botões descem juntos para a linha de baixo, alinhados à direita. O filtro de "Revisões de hoje" fica na linha de baixo do cabeçalho do cartão.
- **A Sequência na Hoje**: no computador, o cartão fica entre os indicadores e as colunas (Ciclos ativos e Revisões de hoje). No celular, fica depois de Próximas etapas, para não empurrar os ciclos para baixo da dobra. A partir de 1280px o resumo (dias seguidos, estado de hoje e legenda) fica à esquerda e o mapa de calor à direita; entre 1024px e 1279px o mapa desce para baixo do resumo. O mapa mostra 26 semanas no computador e as últimas 18 semanas no celular.
- **Nada estoura a largura da tela.** Todo item de grid pode encolher até a sua coluna (`.grid > * { min-width: 0 }` em `src/styles/globals.css`), para que nomes em `truncate`, tabelas e controles largos não alarguem a faixa `auto`. O `SegmentedControl` nunca passa da largura disponível: quando os segmentos não cabem (filtros com nomes longos de Ciclo, por exemplo), o trilho rola na horizontal e já abre com o segmento escolhido à vista. Tabelas largas rolam dentro do próprio cartão. Em Registros e Revisões, datas, números e ações não quebram linha; nomes longos cedem espaço e cortam com `title`.

## Componentes do BoardUI

Instalados de `list_components` do MCP do BoardUI: Button, IconButton, LinkButton, Input, Textarea, Select, SegmentedControl, Chip, Counter, Avatar, Modal e AlertDialog, Progress, Table, Dropdown, CloseButton. Antes de escrever um elemento à mão, procure-o em `src/components/`; se faltar, instale-o em vez de imitá-lo.

- Chip: `lime` = positivo ou concluído, `rose` = queda, `blue` = informação, `purple` = horas extras, `yellow` = pausado, `neutral` = sem estado.
- Progress: trilho `ProgressTrack`; azul no andamento, `text-chart-2` (verde) quando a etapa fecha 100%.
- Input, Textarea e Select: o campo inválido sempre diz por quê, sob ele: `errorMessage` ou, sem ela, `mensagemDeValidacao` (`src/components/base/input/hint-text.tsx`), em pt-BR qualquer que seja o idioma do navegador.
- Select: o menu acompanha a largura do gatilho e cresce até 320px; textos maiores quebram linha.
- ButtonLink, IconLinkButton e LinkButton com `href`: rotas do app navegam com `next/link`; `download`, `target`, `/api/*`, âncoras e endereços externos ficam em `<a>`.
- Modal: no computador centralizado; abaixo de 1024px abre como folha colada ao rodapé (`sheetOnMobile`).

## Páginas da Extensão de bloqueio

A extensão (`extensao/`) não tem Tailwind nem build, então a página de bloqueio e as opções refazem os componentes do BoardUI (Button, Input, Chip, o cartão da tela Entrar) em CSS simples, em `extensao/estilos.css`, sobre as variáveis CSS do tema. Essas variáveis vêm de `extensao/tokens.css`, gerado por `node scripts/tokens-da-extensao.mjs` a partir de `src/styles/theme.css` e `typography.css`: rode o script ao mudar o tema (um teste falha se o arquivo ficar desatualizado). O tema segue o do sistema: claro suave ou escuro. Frames: seção "Extensão de bloqueio (validação)" no Figma.

## Componentes do produto

- **Sidebar** (`src/app/navegacao.tsx`): marca, Hoje, Estatísticas, a seção Ciclos (um item por Ciclo e um "+" para `/ciclos/novo`), o cartão do Cronômetro, Backup, Usuários (só Admin), Sair e o cartão do usuário (abre o seletor de tema). O item da rota atual usa o gradiente do botão primário e `aria-current="page"`. Recolhida, cada item mostra só o ícone (o nome fica transparente, ainda lido pelo leitor de tela, e no `title`), o Counter vira selo no canto do ícone, o cartão do usuário vira só o avatar e o cartão do Cronômetro vira a variante `mini` (ícone e tempo; clicar pausa ou retoma; a partir de 1 hora o tempo passa a H:MM). Só Principal e Ciclos rolam (com `ScrollFade`); marca, Cronômetro, Configurações e conta ficam fixos. Se a janela for baixa demais para eles, a Sidebar inteira rola.
- **Cronômetro** (`src/app/cronometro.tsx`): o provedor guarda o estado e o modal de registro; `CartaoDoCronometro` desenha o cartão da Sidebar, o cartão grande da Hoje no celular e a faixa compacta acima da barra de abas. No modo Pomodoro, o cartão se chama "Pomodoro", conta para trás em MM:SS com "restantes" abaixo e tem um `ProgressTrack` `sm` com "18 de 50 min". Passada a Meta, mostra o total estudado, o Chip azul "Concluído" e "+N min além da meta". A faixa também conta para trás; rodando, usa `RiTimerLine` em `text-accent-500`; pausada, `RiPauseLine` e o tempo em `text-text-secondary`, com "Rodando" ou "Pausado" em `sr-only`. Passada a Meta, "Descansar N min" com a seta, "Parar" e "Registrar e continuar" ocupam uma linha cada. Com Descanso e Cronômetro juntos no celular, a página ganha 48px no fim. Abaixo de Pausar/Parar, o cartão da Sidebar e o cartão grande têm o `Button` secundário "Registrar e continuar" (`RiAddLine`) em linha inteira, desabilitado com menos de 1 minuto sem registrar; depois do primeiro registro, a legenda "N min registrados" (`text-caption-1-medium`, `text-text-tertiary`) aparece sob a Matéria. A faixa e a variante `mini` não têm o botão. O modal aberto por ele diz "Tempo desde o último registro · o cronômetro continua" no lugar de "Duração preenchida pelo cronômetro". Frames: seção "Registrar e continuar (validação)" do Figma.
- **Iniciar com seta** (`src/app/botao-iniciar.tsx`): o `Button` "Iniciar" usa o modo padrão das Configurações. Colada a ele (gap 2px), vem uma seta estreita com o mesmo estilo de botão, que abre um `Dropdown` alinhado à direita, de 300px. Esse menu tem o grupo "Iniciar <Matéria> como", com Livre, Pomodoro de 30 min e Pomodoro de 50 min (ícone, nome e uma linha de apoio; o padrão fica selecionado com o Chip "Padrão" e um check), um divisor e "Mudar o padrão". Fica no topo da Hoje e na Próxima etapa. O ▶ só de ícone das Revisões não tem seta e usa o padrão. Com um Cronômetro existente, o botão, a seta e o ▶ ficam com `aria-disabled` (não `disabled`, para o foco não se perder), com o `title` "Já existe um cronômetro" no botão e no ▶; "Iniciar" no menu ⋮ da Etapa fica desabilitado.
- **Configurações** (`src/app/(app)/configuracoes/page.tsx`): título e subtítulo. O cartão "Cronômetro" (`rounded-3xl`, borda, até 720px) tem "Modo ao apertar Iniciar" com o `SegmentedControl` Livre / Pomodoro de 30 min / Pomodoro de 50 min, que salva na hora e confirma pelo Aviso. Depois vem um divisor e "Notificações", com o Chip da permissão (Permitidas, Não permitidas, Bloqueadas) e o `Button` secundário pequeno "Permitir notificações", e por fim o aviso azul. Na Sidebar, o item fica acima de Backup; no celular, está no menu da conta.
- **StatCard** (`src/app/cartao-de-indicador.tsx`): ícone, rótulo, valor e Chip de variação. Na Hoje, abaixo de 1024px vira o cartão pequeno só com rótulo curto e valor.
- **EtapaRow** (`src/app/lista-etapas.tsx`): alça de arrastar, posição, Matéria, carga, barra com percentual (coluna "Progresso"), o tempo que falta na Volta (coluna "Faltam", "—" na concluída) e um Chip de Situação (Concluída, Próxima etapa com a linha realçada, Em andamento, Não iniciada ou "+<tempo> extra"), mais o menu ⋮ com Iniciar, Registrar, Editar e Remover etapa. As colunas aparecem quando a própria lista tem 672px (`@2xl`), não pela largura da tela. Mais estreita, a linha tem dois andares: Matéria com o Chip "Próxima etapa" ao lado (abaixo dela, se não sobrarem 150px para a Matéria) e, sob ela, a barra com "Faltam 0h21" ou, na concluída, "Concluída" ou "+<tempo> extra".
- **Cartão do Ciclo** (`src/app/cartao-do-ciclo.tsx`): nome, Volta, progresso da Volta e o bloco da Próxima etapa com "Registrar" e "Iniciar".
- **Sequência** (`src/app/cartao-de-sequencia.tsx`): cartão da Hoje derivado dos Registros de estudo de todos os Ciclos, inclusive arquivados, sem tabela própria. Mostra os dias seguidos, "Melhor: N dias", o estado de hoje e o mapa de calor. Com registro na data de hoje, mostra o check e "Hoje já conta"; sem registro, mantém a Sequência que termina ontem com "Hoje ainda não conta" e o `Button` fantasma pequeno "Registrar estudo". Com Ciclos ativos e nenhum Registro, vira o convite "Comece sua sequência" com o `Button` secundário "Registrar estudo"; sem Ciclos, não aparece. As células do mapa têm 16px (10px no celular), raio 4 e gap 6 (4 até 382px, para caber em 360px), com a intensidade de `sequencia/nivel-0` a `sequencia/nivel-4` (sem estudo, até 59 min, 1h–1h59, 2h–2h59, 3h+); hoje ganha contorno `text-primary`, dias futuros ficam a 35% de opacidade e o quadrado da legenda usa 10px (8px no celular). O mapa é uma grade ARIA com uma única parada de tabulação (a célula de hoje): as setas percorrem os dias visíveis, cada célula tem rótulo com data e tempo estudado, `aria-current="date"` em hoje e tooltip no hover e no foco; o resumo textual vem antes do mapa. Não anima.
- **Registrar estudo** (`src/app/formulario-de-registro.tsx`): Matéria, Conteúdo, Data, Duração (Horas e Minutos), Tipo de estudo, Questões, Acertos, o campo calculado Acerto e Anotação; o erro do servidor aparece sob o campo a que se refere, que recebe o foco e rola até ficar à vista. Acerto mostra "—" se os acertos passam das questões ou há valor negativo.
- **Telas de conta**: cartão central de 420px com a marca, título, descrição, campos, botão de largura total e o link para a tela irmã.
- **Estados vazios**: cartão com título, uma frase que diz o que fazer e o botão da ação ("Criar ciclo", "Adicionar etapa", "Registrar estudo"). Sem gráficos zerados.
- **Backup** (`src/app/(app)/backup/page.tsx`, sem frame no Figma): título "Backup" e dois cartões `rounded-3xl` com borda, lado a lado a partir de 1024px e empilhados abaixo. "Exportar" tem uma frase e o `ButtonLink` primário "Exportar backup" (`RiDownload2Line`). "Importar" tem uma frase sobre a substituição, o campo de arquivo e o `Button` primário "Importar backup". O campo (`src/app/importar-backup.tsx`) é um `<input type="file">` oculto, aberto pelo `Button` secundário "Escolher arquivo", com o nome do arquivo ao lado e o erro sob ele. A confirmação usa o `AlertDialog` e o resultado, o Aviso. O `file-upload` do BoardUI não é usado porque simula o envio com uma barra de progresso falsa.
- **Novo ciclo** (`src/app/sugestao-de-ciclo.tsx`, sem frame no Figma): título "Novo ciclo", até 720px. Um cartão com "Nome do ciclo" e "Duração da etapa (h)" (padrão 1) e um cartão "Matérias" (`text-title-3-medium`, com uma frase de apoio). A partir de 1024px cada Matéria é uma linha de grade (nome, "Questões" em `Input`, "Dificuldade" em `Select` Fácil/Média/Difícil, lixeira em `Button` secundário só com ícone), com os rótulos das colunas acima; abaixo, o nome vira a primeira linha com a lixeira e "Questões" e "Dificuldade" dividem a linha seguinte, com rótulo visível. Em baixo da lista, `Input` "Nome da matéria" e o `Button` secundário "Adicionar matéria" (`RiAddLine`). "Visualizar ciclo" (secundário) troca a lista pela prévia das Etapas ("N etapas de 1h · total Nh", lista numerada com a duração) e "Voltar" a traz de volta; "Criar ciclo" é o botão primário. Erros sob o campo da linha ou do nome; o do servidor, em `role="alert"` acima dos botões. Grids de coluna única usam `grid-cols-[minmax(0,1fr)]`, porque a faixa `auto` cresce com a largura intrínseca do `<input>` e estoura a tela. Abaixo da criação manual, o cartão "Importar ciclo" (`src/app/importar-ciclo.tsx`): título `text-title-3-medium` e a frase "Crie um ciclo a partir de um JSON." à esquerda e, à direita (abaixo, quando não cabe), o `SegmentedControl` "Arquivo" / "Colar JSON". Em "Arquivo", o campo "Arquivo do ciclo" igual ao da página Backup (`Button` secundário "Escolher arquivo" sobre um `<input type="file">` oculto que aceita `.json`, nome do arquivo ao lado); em "Colar JSON", o `Textarea` "JSON do ciclo" (10 linhas, placeholder "Cole aqui o JSON do ciclo."). Não há botão que lê a área de transferência: `navigator.clipboard` não existe em HTTP fora de localhost; cola-se com Ctrl+V. O erro sai sob o campo à vista, em `role="alert"`. O `Button` primário "Importar ciclo" (`RiUpload2Line`) fica no rodapé, à direita, como "Criar ciclo", e vira "Importando…" enquanto envia. Ao importar, a página do Ciclo criado abre; o formato está em `docs/importar-ciclo-com-ia.md`.
- **Aviso** (`src/app/aviso.tsx`): passageiro, some em 5s. No celular, no topo, com 16px de margem lateral; a partir de 1024px, a 104px do topo, abaixo do cabeçalho, centralizado no conteúdo ao lado da Sidebar aberta ou recolhida.

## Acessibilidade e movimento

Foco visível em tudo que se opera (`focus-visible:ring-2 ring-border-focus-ring`), alvos de toque de pelo menos 36px, `aria-current="page"` na navegação, rótulos acessíveis nos botões só com ícone. Com `prefers-reduced-motion`, menus só esmaecem (sem escala nem desfoque), botões não encolhem e o indicador de Tabs e do Segmented troca de lugar sem deslizar. O item de menu ou de Select com foco do teclado ganha um anel por dentro, além do fundo. Os menus crescem a partir do gatilho.

Movimento no app: cada animação responde a uma ação do Usuário, e a saída é mais rápida que a entrada. O Aviso entra e sai pelo topo (400ms na entrada, 200ms na saída). Itens que entram ou saem de uma lista (Registros, Etapas) usam `useListaAnimada` com as classes `animate-item-*` (`animate-linha-*` em tabelas, só com fade); acima de 3 itens trocados de uma vez, a lista troca sem animação. Itens clicáveis da navegação usam `button-press-motion`. Raros, com um pouco de festa: o Chip "Concluída" quando uma Etapa chega a 100% (`animate-concluir`) e o anel no cartão quando o pomodoro chega à Meta (`animate-meta-atingida`). Recolher e expandir a Sidebar leva 200ms (`cubic-bezier(0.77,0,0.175,1)`): a largura e o recuo do conteúdo andam juntos, os ícones deslizam até o centro da faixa e os nomes só esmaecem; com `prefers-reduced-motion`, fica só o esmaecer. O destaque do item atual não desliza. Atalhos de teclado e a troca de página não animam.
