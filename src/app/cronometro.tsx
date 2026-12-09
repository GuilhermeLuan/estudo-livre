"use client";

import { RiDeleteBinLine, RiPauseLine, RiPlayLine, RiStopFill, RiTimerLine } from "@remixicon/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, useTransition } from "react";
import type { CronometroAtivo, CronometroParado } from "@/casos-de-uso";
import { Button } from "@/components/base/buttons/button";
import { IconButton } from "@/components/base/buttons/icon-button";
import { Chip } from "@/components/base/badges/chip";
import { ProgressTrack } from "@/components/base/progress/progress";
import { cx } from "@/utils/cx";
import { descartar, iniciar as iniciarNoServidor, parar, pausar, retomar, type ResultadoDoCronometro } from "./acoes-cronometro";
import { Aviso } from "./aviso";
import { type MateriaParaRegistro, RegistroDeEstudo } from "./formulario-de-registro";

const INTERVALO_DE_ATUALIZACAO_MS = 15_000;

const doisDigitos = (n: number) => String(Math.floor(n)).padStart(2, "0");
const relogio = (s: number) => `${doisDigitos(s / 3600)}:${doisDigitos((s % 3600) / 60)}:${doisDigitos(s % 60)}`;
/** No Pomodoro, MM:SS enquanto couber em uma hora. */
const relogioCurto = (s: number) => (s < 3600 ? `${doisDigitos(s / 60)}:${doisDigitos(s % 60)}` : relogio(s));

/** "Livre" ou "Pomodoro de 50 min": o nome do modo do Cronômetro pela Meta do pomodoro. */
export const nomeDoModo = (metaMinutos: number | null) => (metaMinutos ? `Pomodoro de ${metaMinutos} min` : "Livre");

/** O servidor manda os segundos acumulados; daqui o relógio só anda localmente, sem depender da hora do aparelho. */
function useSegundos(segundos: number, rodando: boolean) {
  const [inicio] = useState(() => Date.now());
  const [agora, setAgora] = useState(inicio);
  useEffect(() => {
    if (!rodando) return;
    const t = setInterval(() => setAgora(Date.now()), 250);
    return () => clearInterval(t);
  }, [rodando]);
  return segundos + (rodando ? Math.floor((agora - inicio) / 1000) : 0);
}

/** No Pomodoro, conta para trás até a Meta e, passada a Meta, mostra o total estudado. */
function Tempo({ total, metaMinutos, curto, className }: { total: number; metaMinutos: number | null; curto?: boolean; className?: string }) {
  const meta = (metaMinutos ?? 0) * 60;
  return (
    <span className={cx("tabular-nums", className)} role="timer" aria-live="off">
      {metaMinutos ? relogioCurto(total < meta ? meta - total : total) : curto ? relogioCurto(total) : relogio(total)}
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
  materias: MateriaParaRegistro[];
  /** Matérias de Ciclos arquivados: só a edição de um Registro antigo as usa. */
  materiasArquivadas: MateriaParaRegistro[];
  /** A Matéria da Próxima etapa do primeiro Ciclo, ou a primeira Matéria que existir. */
  materiaPadrao: string;
  /** O modo do botão Iniciar, das Configurações: a Meta do pomodoro, ou nula no Livre. */
  metaPadrao: number | null;
  pendente: boolean;
  /** Abre o modal de registro; com `topicoId` (um Tópico da Matéria), ele já vem escolhido. */
  abrirRegistro: (materiaId?: string, topicoId?: string) => void;
  /**
   * Inicia o Cronômetro na Matéria; com `topicoId`, o registro ao parar sai com o Tópico.
   * Sem `metaMinutos`, usa o modo padrão; `null` é Livre.
   */
  iniciar: (materia: MateriaParaIniciar, metaMinutos?: number | null) => void;
  pausarOuRetomar: () => void;
  pararERegistrar: () => void;
  descartar: () => void;
};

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
  children: React.ReactNode;
};

/** O estado do Cronômetro e o modal de registro, compartilhados pela Sidebar, pela barra de abas e pelas telas. */
export function ProvedorDoCronometro({ ativo, materias, materiasArquivadas, materiaPadrao, metaPadrao, children }: Props) {
  const router = useRouter();
  const [pendente, executar] = useTransition();
  const [aviso, setAviso] = useState<string | null>(null);
  // A sessão guarda o que o formulário precisa: salvar consome o Cronômetro e o card some do servidor,
  // mas o modal precisa continuar montado até mostrar o aviso de sucesso.
  const [registro, setRegistro] = useState<{ aberto: boolean; abertura: number; materiaId: string; topicoId?: string | null; sessao?: CronometroParado }>({
    aberto: false,
    abertura: 0,
    materiaId: "",
  });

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
    materias,
    materiasArquivadas,
    materiaPadrao,
    metaPadrao,
    pendente,
    abrirRegistro: (materiaId, topicoId) => abrir(materiaId ?? materiaPadrao, undefined, topicoId),
    iniciar: (materia, escolhida) => {
      const meta = escolhida === undefined ? metaPadrao : escolhida;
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
        if (!resultado.parado) return setAviso(resultado.erro ?? null);
        abrir(resultado.parado.materiaId, resultado.parado, resultado.parado.topicoId);
      }),
    descartar: () => fazer(descartar),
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
 * acima da barra de abas nas outras rotas. Sem Cronômetro, não desenha nada.
 */
export function CartaoDoCronometro({ variante }: { variante: "cartao" | "grande" | "faixa" | "mini" }) {
  const { ativo } = useCronometro();
  if (!ativo) return null;
  // A chave remonta o relógio local a cada leitura do servidor.
  return <ConteudoDoCartao key={`${ativo.segundos}-${ativo.rodando}`} ativo={ativo} variante={variante} />;
}

function ConteudoDoCartao({ ativo, variante }: { ativo: CronometroAtivo; variante: "cartao" | "grande" | "faixa" | "mini" }) {
  const { pendente, pausarOuRetomar, pararERegistrar, descartar } = useCronometro();
  const total = useSegundos(ativo.segundos, ativo.rodando);
  const { metaMinutos } = ativo;
  const metaAtingida = !!metaMinutos && total >= metaMinutos * 60;
  const tempo = <Tempo total={total} metaMinutos={metaMinutos} />;
  const quem = `${ativo.materia} · ${ativo.ciclo}`;

  // Na Sidebar recolhida: só o ícone e o tempo; clicar pausa ou retoma.
  if (variante === "mini")
    return (
      <button
        type="button"
        disabled={pendente}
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
      <div role="region" aria-label="Cronômetro" className="flex items-center gap-3 rounded-2xl border border-separator-border bg-background-primary-default px-4 py-2 shadow-xs">
        <RiTimerLine className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
        <span className="text-headline-medium text-text-primary">{tempo}</span>
        <span className="min-w-0 flex-1 truncate text-body-regular text-text-secondary">{ativo.materia}</span>
        <Button size="small" disabled={pendente} onClick={pararERegistrar}>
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
        grande ? "gap-3 rounded-3xl bg-background-secondary-default p-5" : "rounded-2xl p-3",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-body-regular text-text-secondary">
          <RiTimerLine className="size-4 shrink-0" aria-hidden />
          <span className="truncate">{metaMinutos ? "Pomodoro" : "Cronômetro"}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          <Situacao rodando={ativo.rodando} metaAtingida={metaAtingida} />
          <IconButton size="small" aria-label="Descartar cronômetro" disabled={pendente} onClick={descartar} icon={RiDeleteBinLine} />
        </span>
      </div>
      <div className="grid gap-0.5">
        <p className={cx("text-text-primary", grande ? "text-[40px] leading-[48px] font-medium" : "text-title-2-medium")}>{tempo}</p>
        {metaMinutos && (
          <p className="text-caption-1-medium text-text-tertiary">{metaAtingida ? `estudados · a meta era ${metaMinutos} min` : "restantes"}</p>
        )}
        <p className="truncate text-body-regular text-text-secondary">{quem}</p>
      </div>
      {metaMinutos && <MetaDoPomodoro total={total} metaMinutos={metaMinutos} />}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="secondary" size={grande ? "medium" : "small"} leadingIcon={ativo.rodando ? RiPauseLine : RiPlayLine} disabled={pendente} onClick={pausarOuRetomar}>
          {ativo.rodando ? "Pausar" : "Retomar"}
        </Button>
        <Button size={grande ? "medium" : "small"} leadingIcon={RiStopFill} disabled={pendente} onClick={pararERegistrar}>
          {grande ? "Parar e registrar" : "Parar"}
        </Button>
      </div>
    </div>
  );
}
