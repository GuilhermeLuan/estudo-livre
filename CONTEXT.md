# Estudo Livre

Aplicação self-hosted e multiusuário para organizar estudos para concursos em ciclos de estudo, registrar sessões de estudo e agendar revisões de tópicos com base no desempenho em questões.

## Linguagem

### Organização

**Usuário**:
Pessoa com conta na instância; todos os dados abaixo pertencem a um único usuário.
_Evitar_: Conta, aluno, estudante

**Admin**:
Usuário que administra a instância (cadastro aberto/fechado, redefinição de senhas). O primeiro usuário criado.
_Evitar_: Superusuário, dono

**Ciclo**:
Sequência ordenada de etapas, estudada em voltas repetidas. Normalmente corresponde a um concurso.
_Evitar_: Plano, cronograma, concurso

**Ciclo arquivado**:
Ciclo fora de uso; seu histórico é mantido e suas revisões ficam suspensas até ser reativado.
_Evitar_: Ciclo excluído, ciclo inativo

**Matéria**:
Disciplina pertencente a exatamente um ciclo; aparece uma só vez nele, mesmo que tenha várias etapas. Matérias de mesmo nome em ciclos diferentes são distintas.
_Evitar_: Disciplina, assunto

**Etapa**:
Visita do ciclo a uma matéria, com posição na ordem do ciclo e carga horária própria. Uma matéria pode ter várias etapas no mesmo ciclo.
_Evitar_: Bloco, linha, matéria repetida

**Carga horária**:
Tempo de estudo que uma etapa precisa acumular para ser concluída em uma volta. A carga da matéria é a soma das cargas de suas etapas.
_Evitar_: Meta, peso

**Questões da prova**:
Quantidade de questões que a prova do concurso dedica a uma Matéria; alimenta a Sugestão de ciclo. Não é o campo de questões de um Registro de estudo.
_Evitar_: Peso, número de questões

**Dificuldade**:
Avaliação do Usuário sobre a própria dificuldade numa Matéria: Fácil, Média ou Difícil. Matéria mais difícil recebe mais Etapas na Sugestão de ciclo.
_Evitar_: Nível, peso

**Sugestão de ciclo**:
Cálculo que transforma as Matérias, com Questões da prova e Dificuldade, em Etapas de duração fixa, na criação do Ciclo; depois de criado, o Ciclo é comum e não guarda que foi sugerido.
_Evitar_: Ciclo automático, plano

**Tópico**:
Item do conteúdo programático de uma matéria (ex.: "IA" em TI). Não tem subtópicos.
_Evitar_: Assunto, conteúdo, item do edital

**Tópico estudado**:
Tópico que o Usuário marcou como estudado ao concluí-lo. Registros de estudo não marcam nem desmarcam.
_Evitar_: Tópico visto, tópico concluído

### Progresso

**Volta**:
Uma passagem completa pelo ciclo; termina quando todas as etapas atingem 100% da carga horária.
_Evitar_: Rodada, iteração

**Progresso da etapa**:
Fração da carga horária da etapa cumprida na volta atual, limitada a 100%. As horas de um registro de estudo preenchem, em ordem, as etapas incompletas da matéria, mesmo fora da ordem do ciclo.
_Evitar_: Saldo, crédito

**Horas extras**:
Horas estudadas de uma matéria além da soma das cargas de suas etapas na volta atual; aparecem como extra na interface e não passam para a volta seguinte.
_Evitar_: Excedente, saldo

**Próxima etapa**:
A primeira etapa, na ordem do ciclo, que ainda não atingiu 100% na volta atual. É uma sugestão, não uma obrigação.
_Evitar_: Etapa atual, matéria da vez

### Estudo

**Registro de estudo**:
Uma sessão de estudo de uma matéria, com data, duração, tipo, questões, acertos, anotação e, opcionalmente, um tópico ou um conteúdo livre.
_Evitar_: Sessão, lançamento, estudo

**Sequência**:
Número de dias consecutivos com pelo menos um Registro de estudo, contados no fuso de Brasília. Enquanto hoje ainda não tem registro, vale a Sequência que termina ontem; se o dia fechar sem estudo, ela zera.
_Evitar_: Ofensiva, streak

**Melhor sequência**:
O maior número de dias consecutivos já alcançado pelo Usuário, considerando todos os Registros de estudo.
_Evitar_: Recorde, melhor ofensiva

**Conteúdo livre**:
Texto digitado num registro de estudo quando ele não se refere a um tópico cadastrado.
_Evitar_: Tópico avulso

**Tipo de estudo**:
Natureza da sessão: Teoria, Exercícios, Revisão, Videoaula ou Leitura de lei.
_Evitar_: Modalidade, categoria

**Cronômetro**:
Medidor único por usuário, com pausa, que ao parar abre um registro de estudo com o tempo ainda não registrado. Roda no modo Livre ou Pomodoro.
_Evitar_: Timer

**Registrar e continuar**:
Registro de estudo feito com o Cronômetro rodando ou pausado, que recebe o tempo desde o último registro sem parar o Cronômetro; a contagem até a Meta do pomodoro segue com o tempo estudado total. Com Cronômetro existente, todo botão "Registrar" do app abre o registro assim.
_Evitar_: Registro parcial, fatiar

**Pomodoro**:
Modo do Cronômetro com uma Meta do pomodoro: conta para trás, avisa com um som ao atingir a Meta e segue contando até o Usuário parar.
_Evitar_: Ciclo pomodoro, sessão

**Meta do pomodoro**:
Duração de 30 ou 50 minutos de tempo estudado, fixada ao iniciar o Cronômetro. Sem Meta, o Cronômetro está no modo Livre.
_Evitar_: Alvo, duração do pomodoro

**Descanso**:
Pausa de 5 a 10 minutos que o Usuário começa ao parar um Pomodoro que atingiu a Meta. Conta para trás só no aparelho e toca um som ao acabar.
_Evitar_: Pausa, intervalo

**Configurações**:
Preferências do Usuário: o modo que o botão Iniciar usa (Livre ou um Pomodoro) e a duração padrão do Descanso.
_Evitar_: Preferências, ajustes

**Extensão de bloqueio**:
Extensão do navegador que bloqueia os Sites bloqueados enquanto o Cronômetro do Usuário está rodando, no Livre ou no Pomodoro. Pausado, parado ou quando não consegue ler o Cronômetro, libera tudo.
_Evitar_: Bloqueador, plugin

**Sites bloqueados**:
Lista de domínios que a Extensão de bloqueio bloqueia, com seus subdomínios; fica na extensão, não no servidor nem no backup.
_Evitar_: Lista negra, blocklist

**Distratores comuns**:
Lista pronta de redes sociais e streaming que a Extensão de bloqueio acrescenta aos Sites bloqueados num clique; não inclui o YouTube, por causa das aulas.
_Evitar_: Sites proibidos

### Revisão

**Cartão de revisão**:
Estado de memorização de um tópico (estabilidade, dificuldade, próxima data), derivado de todos os registros de estudo do tópico.
_Evitar_: Flashcard, card

**Revisão**:
Momento em que um cartão de revisão vence. É cumprida por um registro de estudo do tópico com questões.
_Evitar_: Revisão agendada, tarefa de revisão

**Nota da revisão**:
Avaliação de um registro de estudo para o agendador: Errei, Difícil, Bom ou Fácil.
_Evitar_: Rating, avaliação, score

**Faixas de acerto**:
Limiares de porcentagem de acerto, definidos por ciclo, que convertem um registro em nota da revisão.
_Evitar_: Thresholds, critérios

**Mínimo de questões**:
Quantidade de questões abaixo da qual a nota da revisão é escolhida pelo usuário em vez de calculada.
_Evitar_: Amostra mínima
