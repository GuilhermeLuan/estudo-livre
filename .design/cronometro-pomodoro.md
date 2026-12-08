# Cronômetro: Livre e Pomodoro

> Plan from this document. Each slice below carries its own shape - copy it, do not re-derive it.
> Status: confirmed by Guilherme Luan, 2026-12-07

## Situation

- Project: in steady use (self-hosted, com Cronômetro, Registros, Revisões e PWA instalável já entregues).
- Decision: committed by Guilherme Luan, 2026-12-07, no pedido desta funcionalidade; modos, fim do pomodoro, alcance da notificação e lugar das Configurações confirmados na conversa.
- In flight: copia o Cronômetro único por usuário, que guarda o horário de início no servidor e sobrevive a fechar a aba (ADR-0003). O tema continua no menu da conta e fica de fora.
- At stake: barato de reverter. São uma coluna anulável em `cronometro`, uma tabela pequena e uma rota nova. Nenhum dado existente muda.

## Problem

Ausência. Hoje o Cronômetro só conta para cima, até o Usuário parar. Quem estuda em blocos de 30 ou 50 minutos não tem aviso de fim. O substituto é um timer de celular ou de outro app rodando ao lado do Estudo Livre, e o tempo é cronometrado duas vezes. Não há número medido: é uma instância de um usuário, sem instrumentação. O que sustenta o problema é o relato de uso.

## Success

- Worked if: os blocos de estudo são cronometrados só no Estudo Livre, sem timer externo ao lado.
- Going wrong: o aviso não chega quando deveria (aba em segundo plano, celular), e o timer externo volta.
- Review: depois de uma semana de uso com o padrão em Pomodoro, Guilherme Luan avalia.

## Boundary

In: modo Livre ou Pomodoro (30 ou 50 min) ao iniciar o Cronômetro; contagem regressiva com barra; aviso ao fim (notificação do navegador e Aviso no app); página Configurações com o modo padrão e a permissão de notificações; entradas novas no `CONTEXT.md` (Pomodoro, Meta do pomodoro, Configurações). Também sai "pomodoro" do _Evitar_ do Cronômetro.

Out:
- Pausas curtas e longas entre pomodoros: o pedido é só o aviso de fim.
- Meta com duração livre: só 30 e 50 min.
- Web Push com o app fechado: foi escolhido o alcance "aba aberta" (ADR-0003).
- Mover o Tema para Configurações: fica para depois.
- Levar o modo padrão no backup: é uma preferência que se refaz com um clique.

Unchanged: o Cronômetro continua único por usuário e mantém Pausar, Retomar, Parar e registrar e Descartar. A sugestão de duração do Registro de estudo segue sendo o tempo real estudado.

## Shape

O Pomodoro é um modo do Cronômetro que já existe, não um registro novo. Iniciar grava no próprio `cronometro` uma Meta do pomodoro (30 ou 50 minutos, ou nenhuma no Livre), e todo aparelho deriva dela a contagem regressiva e o momento do aviso. O aviso vive só no cliente: cada aba aberta que vê o tempo estudado cruzar a Meta notifica uma vez. Migrar depois para Web Push muda só o canal do aviso, não o registro. O modo padrão do botão Iniciar é uma preferência por Usuário guardada no servidor.

Web Push (avisar com o app fechado) só compensa se o aviso no celular com a tela bloqueada for indispensável, e hoje isso não foi pedido.

## Key decisions

1. **A Meta do pomodoro fica no `cronometro` e é fixada ao iniciar.** Assim, outro aparelho ou uma aba reaberta mostra a mesma contagem. Ela não muda enquanto o Cronômetro existe. Para trocar de modo, é preciso parar ou descartar.
2. **A Meta conta tempo estudado, sem pausas, e atingi-la não muda nada no servidor.** O Cronômetro continua rodando e o Registro de estudo sai com a duração real, não com a Meta.
3. **O aviso é só do cliente e exige o app aberto em alguma aba.** Não há Web Push nem serviço externo (ADR-0003). Limite aceito: no celular com a tela bloqueada, o navegador suspende a aba e o aviso só aparece ao voltar para o app.
4. **Uma aba avisa no máximo uma vez por Cronômetro, e só se viu o cruzamento acontecer.** Uma aba aberta depois da Meta mostra o Chip "Concluído" sem notificar. Abas do mesmo navegador geram uma notificação só, porque ela substitui a anterior; aparelhos diferentes avisam cada um.
5. **O modo padrão é do Usuário e fica no servidor,** não no navegador, e vale em todo aparelho. Usuário sem preferência salva usa Livre, que é o comportamento de hoje.
6. **A seta ao lado de Iniciar escolhe o modo só daquela vez** e nunca altera o padrão.

## Work

| Slice | Delivers | Status |
|---|---|---|
| [Meta do pomodoro](#meta-do-pomodoro) | Iniciar em Livre, Pomodoro de 30 ou de 50 min; card do Cronômetro com contagem regressiva e barra | open — 2 defaults taken |
| [Fim do pomodoro](#fim-do-pomodoro) | Notificação do navegador e Aviso no app ao atingir a Meta | clear |
| [Configurações](#configurações) | Rota `/configuracoes` com o modo padrão e a permissão de notificações | clear |

Order: Configurações → Meta do pomodoro → Fim do pomodoro. Configurações vem primeiro porque o Iniciar lê o padrão.

Already handled by existing code: Cronômetro já rodando ao iniciar outro → recusa atual ("Já existe um cronômetro rodando…"); Ciclo arquivado → recusa atual; sincronizar com outro aparelho → releitura periódica atual do Cronômetro.

Derivable from the repository, left to the plan: textos dos Avisos, validação e mensagens de erro, todos como o Cronômetro já faz. Formato do relógio: MM:SS quando abaixo de 1 hora, HH:MM:SS acima.

### Meta do pomodoro

**Delivers** a escolha do modo ao iniciar e o card do Cronômetro em modo Pomodoro. **Status: open.** Contém a porta da Key decision 1.

| State | What should happen | Caller sees |
|---|---|---|
| Clique em Iniciar (Hoje, Próxima etapa, Revisões) | Inicia no modo padrão das Configurações | Aviso "Pomodoro de 50 min iniciado em <Matéria>." ou "Cronômetro iniciado em <Matéria>." |
| Seta ao lado de Iniciar | Abre Livre, Pomodoro de 30 min e Pomodoro de 50 min, com o padrão marcado, e "Mudar o padrão", que leva a `/configuracoes`; escolher inicia nesse modo | Menu (Figma, frame 1) |
| Meta diferente de 30 ou 50 | Recusa, nada é gravado | Erro de validação |
| Pomodoro rodando | Conta para trás até 00:00 com barra de progresso | "31:18 restantes · 18 de 50 min" (Figma, frame 2) |
| Pausar | A contagem regressiva congela, como o tempo estudado | Chip "Pausado" |
| Passou da Meta | Continua contando o total estudado | Chip "Concluído", "52:10 estudados", "+2 min além da meta" (Figma, frame 3) |
| Parar e registrar | O Registro de estudo abre com a duração real | Formulário com 52 min, não 50 |
| Modo Livre | Igual a hoje | Card atual, sem barra |

Table `cronometro`: ganha uma coluna, e as linhas existentes ficam nulas (Livre).

| Column | Type | Null | References | Note |
|---|---|---|---|---|
| `meta_minutos` | integer | yes | | 30 ou 50; nulo = Livre. Gravada só ao iniciar |

Alternatives considered: guardar a Meta só no navegador. Isso vence se o Cronômetro deixar de sincronizar entre aparelhos, o que hoje não é o caso.

Open, default taken:
1. O botão só de ícone das Revisões tem espaço para a seta? Padrão adotado: não tem. Ele usa o modo padrão, e a seta fica na Hoje e na Próxima etapa.
2. Como ficam o card `grande` e a `faixa` no celular? Padrão adotado: a faixa mostra o tempo restante, e o card `grande` repete o card da Sidebar. Não foi desenhado; é o próximo frame se o fluxo for aprovado.

### Fim do pomodoro

**Delivers** o aviso ao atingir a Meta. **Status: clear.** Key decisions 3 e 4.

| State | What should happen | Caller sees |
|---|---|---|
| Meta atingida com a aba aberta, mesmo em segundo plano | Notificação do navegador e Aviso no app | "Pomodoro de 50 min concluído", com a Matéria e "pare e registre quando quiser" (Figma, frame 3) |
| Permissão negada ou ainda não pedida | Só o Aviso no app | Aviso no app |
| Primeiro Pomodoro iniciado com a permissão ainda não pedida | O navegador pede a permissão no clique de Iniciar | Diálogo do navegador |
| Aba aberta depois da Meta | Não notifica | Card com o Chip "Concluído" |
| Clique na notificação | Foca a aba do Estudo Livre | Hoje |
| PWA no Android | A notificação passa pelo service worker que o app já registra, porque o Android não aceita notificação criada direto pela página | Mesma notificação |

### Configurações

**Delivers** a rota `/configuracoes`, aberta pelo item "Configurações" na Sidebar e no menu da conta. **Status: clear.** Key decision 5.

| State | What should happen | Caller sees |
|---|---|---|
| Primeiro acesso | Modo padrão Livre, sem linha salva | Controle segmentado em Livre (Figma, frame 4) |
| Troca o modo padrão | Salva na hora, sem botão Salvar | Aviso "Padrão salvo." |
| Notificações não permitidas | Mostra o estado e o botão que pede a permissão | Chip "Não permitidas" e "Permitir notificações" |
| Notificações bloqueadas no navegador | Explica que só o navegador desbloqueia | Chip "Bloqueadas" e o texto de ajuda |
| Notificações permitidas | Mostra só o estado | Chip "Permitidas" |

Table `configuracao`, nova; nenhuma tabela existente muda além de `cronometro` (slice anterior).

| Column | Type | Null | References | Note |
|---|---|---|---|---|
| `usuario_id` | text | no | `user.id` | Chave primária; some com o Usuário (cascade) |
| `meta_padrao_minutos` | integer | yes | | 30 ou 50; nulo = Livre |

Alternatives considered: colunas extras em `user`. Isso vence se o Better Auth precisar ler a preferência, o que não acontece.

## Sources

- Figma "Estudo Livre — BoardUI", seção "Cronômetro — Livre e Pomodoro (validação)", página Telas, frames 1 a 4: https://www.figma.com/design/ig7Pq2uPxPWjeWuCKmTuBW?node-id=22-2041
- `docs/adr/0003-self-hosted-sem-servicos-externos.md`: sem serviços externos e Cronômetro que sobrevive a fechar a aba.
- `CONTEXT.md`: Cronômetro e Registro de estudo.
