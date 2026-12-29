"use client";

import { RiAddLine, RiArrowDownSLine, RiCupLine, RiDeleteBinLine, RiPauseLine, RiPlayLine, RiSkipForwardLine, RiStopFill, RiTimerLine } from "@remixicon/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import type { CronometroAtivo, CronometroParado } from "@/casos-de-uso";
import { Button, buttonStyles } from "@/components/base/buttons/button";
import { Dropdown, DropdownGroup, DropdownItem, DropdownPopover, DropdownTrigger } from "@/components/base/dropdown/dropdown";
import { DESCANSOS, TRECHO_MINIMO_SEGUNDOS } from "@/dominio";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Chip } from "@/components/base/badges/chip";
import { ProgressTrack } from "@/components/base/progress/progress";
import { cx } from "@/utils/cx";
import { continuar, descartar, iniciar as iniciarNoServidor, parar, pausar, retomar, type ResultadoDoCronometro } from "./acoes-cronometro";
import { Aviso } from "./aviso";
import { type MateriaParaRegistro, RegistroDeEstudo } from "./formulario-de-registro";
import { type Leitura, lerCronometro, totalDaLeitura } from "./relogio";
import { liberarSom, tocarSinal } from "./sinal";

const INTERVALO_DE_ATUALIZACAO_MS = 15_000;

const doisDigitos = (n: number) => String(Math.floor(n)).padStart(2, "0");
const relogio = (s: number) => `${doisDigitos(s / 3600)}:${doisDigitos((s % 3600) / 60)}:${doisDigitos(s % 60)}`;
/** No Pomodoro, MM:SS enquanto couber em uma hora. */
const relogioCurto = (s: number) => (s < 3600 ? `${doisDigitos(s / 60)}:${doisDigitos(s % 60)}` : relogio(s));

/** "Livre" ou "Pomodoro de 50 min": o nome do modo do Cronômetro pela Meta do pomodoro. */
export const nomeDoModo = (metaMinutos: number | null) => (metaMinutos ? `Pomodoro de ${metaMinutos} min` : "Livre");

const aCadaQuartoDeSegundo = (avisar: () => void) => {
  const t = setInterval(avisar, 250);
  return () => clearInterval(t);
};

/** O servidor manda os segundos acumulados; daqui o relógio só anda localmente, sem depender da hora do aparelho. */
const useSegundos = (leitura: Leitura) =>
  useSyncExternalStore(
    aCadaQuartoDeSegundo,
    () => totalDaLeitura(leitura),
    () => leitura.segundos,
  );

/** No Pomodoro, conta para trás até a Meta e, passada a Meta, mostra o total estudado. Com `curto`, H:MM a partir de 1 hora. */
function Tempo({ total, metaMinutos, curto, className }: { total: number; metaMinutos: number | null; curto?: boolean; className?: string }) {
  const meta = (metaMinutos ?? 0) * 60;
  const segundos = total < meta ? meta - total : total;
  return (
    <span className={cx("tabular-nums", className)} role="timer" aria-live="off">
      {curto && segundos >= 3600
        ? `${Math.floor(segundos / 3600)}:${doisDigitos((segundos % 3600) / 60)}`
        : metaMinutos || curto
          ? relogioCurto(segundos)
          : relogio(segundos)}
    </span>
  );
}

/** Avisa pelo navegador, se o Usuário permitiu; no Android só o service worker consegue mostrar a notificação. */
async function notificar(titulo: string, corpo: string) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const opcoes = { body: corpo, tag: "pomodoro", icon: "/icons/icon-192.png" };
  try {
    const registro = await navigator.serviceWorker?.getRegistration();
    if (registro) await registro.showNotification(titulo, opcoes);
    else new Notification(titulo, opcoes);
  } catch {
    // Sem notificação, o Aviso no app já avisou.
  }
}

type Contexto = {
  ativo: CronometroAtivo | null;
  /** A última leitura do servidor: os cartões contam a partir dela, inclusive os que aparecem depois. */
  leitura: Leitura;
  materias: MateriaParaRegistro[];
  /** Matérias de Ciclos arquivados: só a edição de um Registro antigo as usa. */
  materiasArquivadas: MateriaParaRegistro[];
  /** A Matéria da Próxima etapa do primeiro Ciclo, ou a primeira Matéria que existir. */
  materiaPadrao: string;
  /** O modo do botão Iniciar, das Configurações: a Meta do pomodoro, ou nula no Livre. */
  metaPadrao: number | null;
  pendente: boolean;
  /**
   * Abre o modal de registro; com `topicoId` (um Tópico da Matéria), ele já vem escolhido. Com um
   * Cronômetro existente, abre como "Registrar e continuar", com o tempo ainda não registrado.
   */
  abrirRegistro: (materiaId?: string, topicoId?: string) => void;
  /**
   * Inicia o Cronômetro na Matéria; com `topicoId`, o registro ao parar sai com o Tópico.
   * Sem `metaMinutos`, usa o modo padrão; `null` é Livre.
   */
  iniciar: (materia: MateriaParaIniciar, metaMinutos?: number | null) => void;
  pausarOuRetomar: () => void;
  pararERegistrar: () => void;
  /** Abre o registro com o tempo desde o último registro; o Cronômetro segue como está. */
  registrarEContinuar: () => void;
  descartar: () => void;
  /** O Descanso em curso, que vive só neste aparelho: quando acaba (em ms) e quantos minutos dura. */
  descanso: Descanso | null;
  /** O Descanso sugerido, das Configurações. */
  descansoPadrao: number;
  /** Para o Pomodoro, abre o registro e começa o Descanso de `minutos`. */
  descansar: (minutos: number) => void;
  pularDescanso: () => void;
};

type Descanso = { fim: number; minutos: number };
const CHAVE_DO_DESCANSO = "estudo-livre:descanso";

export type MateriaParaIniciar = { materiaId: string; nome: string; topicoId?: string };

const CronometroContext = createContext<Contexto | null>(null);

export function useCronometro() {
  const contexto = useContext(CronometroContext);
  if (!contexto) throw new Error("useCronometro fora do ProvedorDoCronometro");
  return contexto;
}

type Props = {
  ativo: CronometroAtivo | null;
  materias: MateriaParaRegistro[];
  materiasArquivadas: MateriaParaRegistro[];
  materiaPadrao: string;
  metaPadrao: number | null;
  descansoPadrao: number;
  children: React.ReactNode;
};

/** Por que "Iniciar" está desabilitado; o resto da frase está na recusa do servidor. */
export const CRONOMETRO_EXISTENTE = "Já existe um cronômetro";

/** O estado do Cronômetro e o modal de registro, compartilhados pela Sidebar, pela barra de abas e pelas telas. */
export function ProvedorDoCronometro({ ativo, materias, materiasArquivadas, materiaPadrao, metaPadrao, descansoPadrao, children }: Props) {
  const router = useRouter();
  const [pendente, comecar] = useTransition();
  // Os botões ficam com aria-disabled, que não tira o foco do teclado: a trava do clique repetido é esta.
  const executar = (acao: () => Promise<void>) => {
    if (!pendente) comecar(acao);
  };
  const [aviso, setAviso] = useState<string | null>(null);
  // Cada leitura do servidor chega como um objeto novo e reancora o relógio, sem remontar os cartões.
  const [leitura, setLeitura] = useState(() => lerCronometro(ativo));
  if (leitura.ativo !== ativo) setLeitura(lerCronometro(ativo, leitura));
  // A sessão guarda o que o formulário precisa: salvar consome o Cronômetro e o card some do servidor,
  // mas o modal precisa continuar montado até mostrar o aviso de sucesso.
  const [registro, setRegistro] = useState<{ aberto: boolean; abertura: number; materiaId: string; topicoId?: string | null; sessao?: CronometroParado }>({
    aberto: false,
    abertura: 0,
    materiaId: "",
  });

  // O Descanso sobrevive a recarregar a página: guardado no aparelho.
  const [descanso, setDescansoLocal] = useState<Descanso | null>(null);
  const guardarDescanso = (d: Descanso | null) => {
    setDescansoLocal(d);
    if (d) localStorage.setItem(CHAVE_DO_DESCANSO, JSON.stringify(d));
    else localStorage.removeItem(CHAVE_DO_DESCANSO);
  };
  useEffect(() => {
    try {
      const salvo = JSON.parse(localStorage.getItem(CHAVE_DO_DESCANSO) ?? "null") as Descanso | null;
      if (salvo && salvo.fim > Date.now()) setDescansoLocal(salvo);
      else localStorage.removeItem(CHAVE_DO_DESCANSO);
    } catch {
      localStorage.removeItem(CHAVE_DO_DESCANSO);
    }
  }, []);
  useEffect(() => {
    if (!descanso) return;
    const t = setTimeout(() => {
      tocarSinal(false);
      setAviso("Descanso concluído. Hora de voltar a estudar.");
      void notificar("Descanso concluído", "Hora de voltar a estudar.");
      setDescansoLocal(null);
      localStorage.removeItem(CHAVE_DO_DESCANSO);
    }, Math.max(0, descanso.fim - Date.now()));
    return () => clearTimeout(t);
  }, [descanso]);

  // O estado vive no servidor: relê ao voltar para a aba e, com a aba aberta, a cada poucos segundos,
  // para refletir o que foi feito em outro aparelho.
  const existe = ativo !== null;
  useEffect(() => {
    const atualizar = () => document.visibilityState === "visible" && router.refresh();
    document.addEventListener("visibilitychange", atualizar);
    const periodico = existe ? setInterval(atualizar, INTERVALO_DE_ATUALIZACAO_MS) : undefined;
    return () => {
      document.removeEventListener("visibilitychange", atualizar);
      clearInterval(periodico);
    };
  }, [router, existe]);

  // O fim do Pomodoro: só a aba que vê a Meta chegar avisa, e uma vez. Aberta depois da Meta, não avisa.
  const metaMinutos = ativo?.metaMinutos ?? null;
  const restante = metaMinutos && ativo?.rodando ? metaMinutos * 60 - ativo.segundos : null;
  const quem = ativo ? `${ativo.materia} · ${ativo.ciclo}` : "";
  useEffect(() => {
    if (restante === null || restante <= 0) return;
    const t = setTimeout(() => {
      tocarSinal();
      setAviso(`${nomeDoModo(metaMinutos)} concluído. O cronômetro continua contando.`);
      void notificar(`${nomeDoModo(metaMinutos)} concluído`, `${quem}. O cronômetro continua contando: pare e registre quando quiser.`);
    }, restante * 1000);
    return () => clearTimeout(t);
  }, [restante, metaMinutos, quem]);

  const abrir = (materiaId: string, sessao?: CronometroParado, topicoId?: string | null) =>
    setRegistro((r) => ({ aberto: true, abertura: r.abertura + 1, materiaId, topicoId, sessao }));

  function fazer(acao: () => Promise<ResultadoDoCronometro>) {
    executar(async () => {
      const resultado = await acao();
      setAviso(resultado.erro ?? resultado.aviso ?? null);
    });
  }

  const contexto: Contexto = {
    ativo,
    leitura,
    materias,
    materiasArquivadas,
    materiaPadrao,
    metaPadrao,
    pendente,
    abrirRegistro: (materiaId, topicoId) => {
      if (!ativo) return abrir(materiaId ?? materiaPadrao, undefined, topicoId);
      // O tempo do Cronômetro não pode virar também um registro manual. Sem 1 minuto a registrar, abre manual.
      executar(async () => {
        const { parado } = await continuar();
        if (!parado) return abrir(materiaId ?? materiaPadrao, undefined, topicoId);
        abrir(materiaId ?? parado.materiaId, parado, topicoId ?? (materiaId && materiaId !== parado.materiaId ? null : parado.topicoId));
      });
    },
    iniciar: (materia, escolhida) => {
      const meta = escolhida === undefined ? metaPadrao : escolhida;
      liberarSom();
      // Com um Cronômetro existente o servidor recusa: o Descanso em curso segue.
      if (!ativo) guardarDescanso(null);
      // Ainda no clique: o navegador só pede a permissão em resposta a um gesto do Usuário.
      if (meta && "Notification" in window && Notification.permission === "default") void Notification.requestPermission();
      executar(async () => {
        const { erro } = await iniciarNoServidor(materia.materiaId, materia.topicoId, meta);
        setAviso(erro ?? (meta ? `${nomeDoModo(meta)} iniciado em ${materia.nome}.` : `Cronômetro iniciado em ${materia.nome}.`));
      });
    },
    pausarOuRetomar: () => fazer(ativo?.rodando ? pausar : retomar),
    pararERegistrar: () =>
      executar(async () => {
        const resultado = await parar();
        if (!resultado.parado) return setAviso(resultado.erro ?? resultado.aviso ?? null);
        abrir(resultado.parado.materiaId, resultado.parado, resultado.parado.topicoId);
      }),
    registrarEContinuar: () =>
      executar(async () => {
        const resultado = await continuar();
        if (!resultado.parado) return setAviso(resultado.erro ?? null);
        abrir(resultado.parado.materiaId, resultado.parado, resultado.parado.topicoId);
      }),
    descartar: () => fazer(descartar),
    descanso,
    descansoPadrao,
    descansar: (minutos) => {
      liberarSom();
      executar(async () => {
        const resultado = await parar();
        if (resultado.erro) return setAviso(resultado.erro);
        guardarDescanso({ fim: Date.now() + minutos * 60_000, minutos });
        // Sem tempo a registrar, o Cronômetro já sumiu: só o Descanso começa.
        if (!resultado.parado) return setAviso(resultado.aviso ?? null);
        abrir(resultado.parado.materiaId, resultado.parado, resultado.parado.topicoId);
      });
    },
    pularDescanso: () => {
      guardarDescanso(null);
      setAviso("Descanso encerrado.");
    },
  };

  return (
    <CronometroContext.Provider value={contexto}>
      {children}
      <RegistroDeEstudo
        aberto={registro.aberto}
        aoMudar={(aberto) => setRegistro((r) => ({ ...r, aberto }))}
        abertura={registro.abertura}
        materias={materias}
        materiaInicial={registro.materiaId}
        topicoInicial={registro.topicoId}
        // Um Tópico inicial só vem de uma Revisão: o registro dela já abre como estudo do tipo Revisão.
        tipoInicial={registro.topicoId ? "Revisão" : undefined}
        sessaoCronometrada={registro.sessao}
        aoSalvar={(texto) => {
          setRegistro((r) => ({ ...r, aberto: false, sessao: undefined }));
          setAviso(texto);
        }}
      />
      <Aviso texto={aviso} aoSumir={() => setAviso(null)} />
    </CronometroContext.Provider>
  );
}

function Situacao({ rodando, metaAtingida }: { rodando: boolean; metaAtingida: boolean }) {
  if (metaAtingida)
    return (
      <Chip variant="caption" color="blue">
        Concluído
      </Chip>
    );
  return (
    <Chip variant="caption" color={rodando ? "lime" : "yellow"}>
      {rodando ? "Rodando" : "Pausado"}
    </Chip>
  );
}

/** A barra até a Meta do pomodoro e quanto falta ou passou. */
function MetaDoPomodoro({ total, metaMinutos }: { total: number; metaMinutos: number }) {
  const minutos = Math.floor(total / 60);
  return (
    <div className="grid gap-1">
      <ProgressTrack percentage={(total / (metaMinutos * 60)) * 100} size="sm" className={cx(minutos >= metaMinutos && "text-accent-600")} />
      <span className="text-caption-1-medium text-text-secondary">
        {minutos > metaMinutos ? `+${minutos - metaMinutos} min além da meta` : `${minutos} de ${metaMinutos} min`}
      </span>
    </div>
  );
}

/**
 * O card do Cronômetro: `cartao` na Sidebar, `grande` no topo da Hoje no celular e `faixa` compacta
 * acima da barra de abas nas outras rotas. Mostra também o Descanso; sem os dois, não desenha nada.
 */
export function CartaoDoCronometro({ variante }: { variante: "cartao" | "grande" | "faixa" | "mini" }) {
  const { ativo, descanso } = useCronometro();
  if (!ativo && !descanso) return null;
  // Registro cancelado: o Cronômetro parado continua e o Descanso aparece acima dele.
  return (
    <div
      className={cx(
        "grid gap-2",
        // A faixa do celular sobe de baixo, de onde fica a barra de abas, quando o Cronômetro começa.
        variante === "faixa" && "transition-[translate,opacity] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] starting:opacity-0 motion-safe:starting:translate-y-[calc(100%+88px)]",
      )}
    >
      {descanso && <CartaoDoDescanso descanso={descanso} variante={variante} />}
      {/* A chave só muda com outro Cronômetro: o foco e o menu aberto sobrevivem às leituras do servidor. */}
      {ativo && <ConteudoDoCartao key={ativo.iniciadoEm.getTime()} ativo={ativo} variante={variante} />}
    </div>
  );
}

function ConteudoDoCartao({ ativo, variante }: { ativo: CronometroAtivo; variante: "cartao" | "grande" | "faixa" | "mini" }) {
  const { leitura, pendente, pausarOuRetomar, pararERegistrar, registrarEContinuar, descartar } = useCronometro();
  const total = useSegundos(leitura);
  const { metaMinutos } = ativo;
  const metaAtingida = !!metaMinutos && total >= metaMinutos * 60;
  // O anel só acende quando a Meta é alcançada com o cartão na tela, não ao reabrir o app depois dela.
  const [metaAntes, setMetaAntes] = useState(metaAtingida);
  const [acabouAMeta, setAcabouAMeta] = useState(false);
  if (metaAtingida !== metaAntes) {
    setMetaAntes(metaAtingida);
    setAcabouAMeta(metaAtingida);
  }
  const anel = acabouAMeta && "animate-meta-atingida";
  const tempo = <Tempo total={total} metaMinutos={metaMinutos} />;
  const quem = `${ativo.materia} · ${ativo.ciclo}`;

  // Na Sidebar recolhida: só o ícone e o tempo; clicar pausa ou retoma.
  if (variante === "mini")
    return (
      <button
        type="button"
        aria-disabled={pendente || undefined}
        onClick={pausarOuRetomar}
        aria-label={`${ativo.rodando ? "Pausar" : "Retomar"} o cronômetro de ${quem}`}
        title={quem}
        className={cx(
          "grid justify-items-center gap-0.5 rounded-xl border border-separator-border bg-background-primary-default py-2 text-caption-2-medium outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring",
          metaAtingida ? "text-text-primary" : "text-text-secondary",
        )}
      >
        {ativo.rodando ? <RiTimerLine className="size-4 text-accent-500" aria-hidden /> : <RiPauseLine className="size-4" aria-hidden />}
        <Tempo total={total} metaMinutos={metaMinutos} curto />
      </button>
    );

  if (variante === "faixa")
    return (
      <div role="region" aria-label="Cronômetro" className={cx(anel, "flex items-center gap-3 rounded-2xl border border-separator-border bg-background-primary-default px-4 py-2 shadow-xs")}>
        {ativo.rodando ? <RiTimerLine className="size-5 shrink-0 text-accent-500" aria-hidden /> : <RiPauseLine className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />}
        <span className="sr-only">{ativo.rodando ? "Rodando" : "Pausado"}</span>
        <span className={cx("text-headline-medium", ativo.rodando ? "text-text-primary" : "text-text-secondary")}>{tempo}</span>
        <span className="min-w-0 flex-1 truncate text-body-regular text-text-secondary">{ativo.materia}</span>
        <Button size="small" aria-disabled={pendente || undefined} onClick={pararERegistrar}>
          Parar
        </Button>
      </div>
    );

  const grande = variante === "grande";
  return (
    <div
      role="region"
      aria-label="Cronômetro"
      className={cx(
        "grid gap-2 border border-separator-border bg-background-primary-default shadow-xs",
        anel,
        grande ? "gap-3 rounded-3xl bg-background-secondary-default p-5" : "rounded-2xl p-3",
      )}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="inline-flex min-w-0 items-center gap-1 text-body-regular text-text-secondary">
          <RiTimerLine className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{metaMinutos ? "Pomodoro" : "Cronômetro"}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          <Situacao rodando={ativo.rodando} metaAtingida={metaAtingida} />
          <IconButton size="small" aria-label="Descartar cronômetro" aria-disabled={pendente || undefined} onClick={descartar} icon={RiDeleteBinLine} />
        </span>
      </div>
      <div className="grid gap-0.5">
        <p className={cx("text-text-primary", grande ? "text-[40px] leading-[48px] font-medium" : "text-title-2-medium")}>{tempo}</p>
        {metaMinutos && (
          <p className="text-caption-1-medium text-text-tertiary">{metaAtingida ? `estudados · a meta era ${metaMinutos} min` : "restantes"}</p>
        )}
        <p className="truncate text-body-regular text-text-secondary">{quem}</p>
        {ativo.registradoSegundos > 0 && <p className="text-caption-1-medium text-text-tertiary">{Math.round(ativo.registradoSegundos / 60)} min registrados</p>}
      </div>
      {metaMinutos && <MetaDoPomodoro total={total} metaMinutos={metaMinutos} />}
      <div className="grid grid-cols-2 gap-2">
        {metaAtingida ? (
          <BotaoDescansar tamanho={grande ? "medium" : "small"} />
        ) : (
          <Button variant="secondary" size={grande ? "medium" : "small"} leadingIcon={ativo.rodando ? RiPauseLine : RiPlayLine} aria-disabled={pendente || undefined} onClick={pausarOuRetomar}>
            {ativo.rodando ? "Pausar" : "Retomar"}
          </Button>
        )}
        <Button size={grande ? "medium" : "small"} leadingIcon={RiStopFill} className={cx(metaAtingida && "col-span-2")} aria-disabled={pendente || undefined} onClick={pararERegistrar}>
          {grande ? "Parar e registrar" : "Parar"}
        </Button>
        <Button
          variant="secondary"
          size={grande ? "medium" : "small"}
          leadingIcon={RiAddLine}
          className="col-span-2"
          aria-disabled={pendente || undefined}
          disabled={total - ativo.registradoSegundos < TRECHO_MINIMO_SEGUNDOS}
          onClick={registrarEContinuar}
        >
          Registrar e continuar
        </Button>
      </div>
    </div>
  );
}

/**
 * "Descansar" com a seta ao lado, no fim do Pomodoro: o clique usa o Descanso das Configurações;
 * a seta escolhe de 5 a 10 minutos só desta vez. Os dois param o Pomodoro e abrem o registro.
 */
function BotaoDescansar({ tamanho }: { tamanho: "medium" | "small" }) {
  const { descansar, descansoPadrao, pendente } = useCronometro();
  const [aberto, setAberto] = useState(false);
  return (
    <div className="col-span-2 flex min-w-0 gap-0.5">
      <Button variant="secondary" size={tamanho} leadingIcon={RiCupLine} aria-disabled={pendente || undefined} className="min-w-0 flex-1" aria-label={`Parar e descansar ${descansoPadrao} min`} onClick={() => descansar(descansoPadrao)}>
        Descansar {descansoPadrao} min
      </Button>
      <Dropdown isOpen={aberto} onOpenChange={setAberto}>
        <DropdownTrigger
          isDisabled={pendente}
          aria-label="Escolher os minutos de descanso"
          className={cx(buttonStyles.base, buttonStyles.size[tamanho], buttonStyles.variant.secondary, "w-7 shrink-0 px-0 disabled:opacity-50")}
        >
          <RiArrowDownSLine className={buttonStyles.icon[tamanho]} aria-hidden />
        </DropdownTrigger>
        <DropdownPopover aria-label="Minutos de descanso" placement="top end" className="w-[240px]">
          <DropdownGroup label="Parar e descansar por">
            {DESCANSOS.map((minutos) => (
              <DropdownItem
                key={minutos}
                selected={minutos === descansoPadrao}
                onSelect={() => {
                  setAberto(false);
                  descansar(minutos);
                }}
              >
                <span className="flex-1 text-start text-body-medium text-text-primary">{minutos} min</span>
                {minutos === descansoPadrao && (
                  <Chip variant="caption" color="neutral">
                    Padrão
                  </Chip>
                )}
              </DropdownItem>
            ))}
          </DropdownGroup>
        </DropdownPopover>
      </Dropdown>
    </div>
  );
}

/** Conta o Descanso para trás pelo relógio do aparelho, onde ele vive. */
function useRestante(fim: number) {
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  return Math.max(0, Math.ceil((fim - agora) / 1000));
}

function CartaoDoDescanso({ descanso, variante }: { descanso: Descanso; variante: "cartao" | "grande" | "faixa" | "mini" }) {
  const { pularDescanso } = useCronometro();
  const restante = useRestante(descanso.fim);
  const tempo = (
    <span className="tabular-nums" role="timer" aria-live="off">
      {relogioCurto(restante)}
    </span>
  );

  // Na Sidebar recolhida: só o ícone e o tempo; Pular fica no cartão da Sidebar aberta.
  if (variante === "mini")
    return (
      <div role="region" aria-label="Descanso" title="Descanso" className="grid justify-items-center gap-0.5 rounded-xl border border-separator-border bg-background-primary-default py-2 text-caption-2-medium text-text-secondary">
        <RiCupLine className="size-4 text-accent-500" aria-hidden />
        {tempo}
      </div>
    );

  if (variante === "faixa")
    return (
      <div role="region" aria-label="Descanso" className="flex items-center gap-3 rounded-2xl border border-separator-border bg-background-primary-default px-4 py-2 shadow-xs">
        <RiCupLine className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
        <span className="text-headline-medium text-text-primary">{tempo}</span>
        <span className="min-w-0 flex-1 truncate text-body-regular text-text-secondary">Descanso</span>
        <Button variant="secondary" size="small" onClick={pularDescanso}>
          Pular
        </Button>
      </div>
    );

  const grande = variante === "grande";
  return (
    <div
      role="region"
      aria-label="Descanso"
      className={cx(
        "grid gap-2 border border-separator-border bg-background-primary-default shadow-xs",
        grande ? "gap-3 rounded-3xl bg-background-secondary-default p-5" : "rounded-2xl p-3",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-body-regular text-text-secondary">
          <RiCupLine className="size-4 shrink-0" aria-hidden />
          <span className="truncate">Descanso</span>
        </span>
        <Chip variant="caption" color="blue">
          {descanso.minutos} min
        </Chip>
      </div>
      <div className="grid gap-0.5">
        <p className={cx("text-text-primary", grande ? "text-[40px] leading-[48px] font-medium" : "text-title-2-medium")}>{tempo}</p>
        <p className="text-caption-1-medium text-text-tertiary">restantes de descanso</p>
      </div>
      <ProgressTrack percentage={100 - (restante / (descanso.minutos * 60)) * 100} size="sm" />
      <Button variant="secondary" size={grande ? "medium" : "small"} leadingIcon={RiSkipForwardLine} onClick={pularDescanso}>
        Pular descanso
      </Button>
    </div>
  );
}
