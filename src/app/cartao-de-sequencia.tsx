"use client";

import { RiAddLine, RiCheckboxCircleFill, RiFireLine, RiTimeLine } from "@remixicon/react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import type { Sequencia } from "@/sequencia";
import { Button } from "@/components/base/buttons/button";
import { cx } from "@/utils/cx";
import { tempo } from "./formato";
import { COR_DO_NIVEL, DIAS_DA_SEMANA, SEMANAS_NO_CELULAR, formatarDiaCurto, formatarDiaLongo, indiceDoDiaDaSemana, nivelDoDia, rotulosDeMeses } from "./sequencia-visual";
import { useCronometro } from "./cronometro";

type Posicao = { semana: number; dia: number };

function posicaoInicial(semanas: Sequencia["semanas"], hoje: string): Posicao {
  const semana = semanas.findIndex((s) => s.dias.some((d) => d.dia === hoje));
  return { semana: semana < 0 ? Math.max(0, semanas.length - 1) : semana, dia: indiceDoDiaDaSemana(hoje) };
}

/** Acompanha o ponto de quebra em que o mapa passa a esconder as primeiras semanas (abaixo de 1024px). */
function useTelaEstreita() {
  const [estreita, setEstreita] = useState(false);
  useEffect(() => {
    const consulta = window.matchMedia("(max-width: 1023px)");
    const atualizar = () => setEstreita(consulta.matches);
    atualizar();
    consulta.addEventListener("change", atualizar);
    return () => consulta.removeEventListener("change", atualizar);
  }, []);
  return estreita;
}

/** O mapa de calor: 26 semanas no computador e as últimas 18 no celular, com navegação por setas. */
function MapaDeCalor({ sequencia }: { sequencia: Sequencia }) {
  const { hoje, semanas } = sequencia;
  const inicioNoCelular = Math.max(0, semanas.length - SEMANAS_NO_CELULAR);
  const rotulosNoComputador = rotulosDeMeses(semanas, 0);
  const rotulosNoCelular = rotulosDeMeses(semanas, inicioNoCelular);
  const [foco, setFoco] = useState<Posicao>(() => posicaoInicial(semanas, hoje));
  const telaEstreita = useTelaEstreita();
  // Se a janela estreitar depois que o foco estava numa semana escondida, a parada de tabulação
  // passa para a primeira semana visível em vez de sumir.
  const focoVisivel = telaEstreita && foco.semana < inicioNoCelular ? { semana: inicioNoCelular, dia: foco.dia } : foco;
  const grade = useRef<HTMLDivElement>(null);

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>, semana: number, dia: number) => {
    if (evento.altKey || evento.ctrlKey || evento.metaKey) return;
    const passos: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const passo = passos[evento.key];
    if (!passo || semanas.length === 0) return;
    evento.preventDefault();
    const proximaSemana = Math.min(semanas.length - 1, Math.max(0, semana + passo[0]));
    const proximoDia = Math.min(DIAS_DA_SEMANA.length - 1, Math.max(0, dia + passo[1]));
    if (proximaSemana === semana && proximoDia === dia) return;
    const alvo = grade.current?.querySelector<HTMLElement>(`[data-semana="${proximaSemana}"][data-dia="${proximoDia}"]`);
    // As colunas escondidas no celular continuam no DOM, mas não podem receber foco.
    if (alvo && alvo.getClientRects().length > 0) {
      setFoco({ semana: proximaSemana, dia: proximoDia });
      alvo.focus();
    }
  };

  return (
    <div className="w-fit max-w-full">
      <p id="instrucoes-do-mapa" className="sr-only">
        Use as setas do teclado para percorrer os dias do mapa.
      </p>
      <div aria-hidden="true" className="relative mb-2 hidden h-4 lg:block">
        {rotulosNoComputador.map(({ coluna, rotulo }) => (
          <span key={coluna} className="absolute top-0 text-caption-2-regular whitespace-nowrap text-text-secondary" style={{ left: 32 + Math.min(coluna * 22, 566 - 30) }}>
            {rotulo}
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="relative mb-1.5 h-[15px] lg:hidden max-[382px]:hidden">
        {rotulosNoCelular.map(({ coluna, rotulo }) => (
          <span key={coluna} className="absolute top-0 text-caption-2-regular whitespace-nowrap text-text-secondary" style={{ left: 28 + Math.min(coluna * 16, 282 - 30) }}>
            {rotulo}
          </span>
        ))}
      </div>
      <div aria-hidden="true" className="relative mb-1.5 hidden h-[15px] max-[382px]:block lg:hidden">
        {rotulosNoCelular.map(({ coluna, rotulo }) => (
          <span key={coluna} className="absolute top-0 text-caption-2-regular whitespace-nowrap text-text-secondary" style={{ left: 24 + Math.min(coluna * 14, 248 - 30) }}>
            {rotulo}
          </span>
        ))}
      </div>
      <div ref={grade} role="grid" aria-label="Mapa de calor dos últimos meses de estudo" aria-describedby="instrucoes-do-mapa" aria-readonly="true" className="grid gap-1.5">
        {DIAS_DA_SEMANA.map((nomeDoDia, dia) => (
          <div key={nomeDoDia} role="row" className="flex items-center gap-1.5 max-[382px]:gap-1">
            <span aria-hidden="true" className="w-[22px] shrink-0 text-caption-2-regular text-text-secondary max-[382px]:w-5 lg:w-[26px]">
              {dia === 0 || dia === 2 || dia === 4 ? nomeDoDia : ""}
            </span>
            {semanas.map((semana, w) => {
              const celula = semana.dias[dia];
              const futuro = celula.dia > hoje;
              const ehHoje = celula.dia === hoje;
              const nivel = futuro ? 0 : nivelDoDia(celula.minutos);
              const rotulo = `${formatarDiaLongo(celula.dia)}${ehHoje ? " · hoje" : futuro ? " · ainda não chegou" : celula.minutos > 0 ? ` · ${tempo(celula.minutos)} de estudo` : " · sem estudo"}`;
              const tooltip = `${formatarDiaCurto(celula.dia)} · ${futuro ? "—" : celula.minutos > 0 ? tempo(celula.minutos) : "Sem estudo"}`;
              return (
                <div
                  key={celula.dia}
                  role="gridcell"
                  aria-label={rotulo}
                  aria-current={ehHoje ? "date" : undefined}
                  data-semana={w}
                  data-dia={dia}
                  tabIndex={focoVisivel.semana === w && focoVisivel.dia === dia ? 0 : -1}
                  onFocus={() => setFoco({ semana: w, dia })}
                  onKeyDown={(evento) => aoTeclar(evento, w, dia)}
                  className={cx(
                    "group relative size-2.5 shrink-0 rounded-[3px] outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-border-focus-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background-secondary-default max-[343px]:shrink lg:size-4 lg:rounded",
                    COR_DO_NIVEL[nivel],
                    futuro && "opacity-[0.35]",
                    w < inicioNoCelular && "max-lg:hidden",
                  )}
                >
                  {ehHoje && <span aria-hidden="true" className="pointer-events-none absolute -inset-[3px] rounded-[5px] border-[1.5px] border-text-primary lg:rounded-[7px]" />}
                  <span
                    role="tooltip"
                    className={cx(
                      "pointer-events-none absolute bottom-full z-10 mb-2 hidden rounded-md bg-text-primary px-2 py-1 text-caption-1-medium whitespace-nowrap text-background-primary-default shadow-md group-hover:block group-focus:block",
                      w <= 10 ? "start-0" : w >= 23 ? "end-0" : "start-1/2 -translate-x-1/2",
                    )}
                  >
                    {tooltip}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * O cartão "Sequência" da Hoje: dias seguidos, melhor sequência e um mapa de calor dos últimos meses.
 * Sem nenhum Registro de estudo, vira o convite para começar; com registro, mostra o estado de hoje e o mapa.
 */
export function CartaoDeSequencia({ sequencia, className }: { sequencia: Sequencia; className?: string }) {
  const { abrirRegistro, materias } = useCronometro();
  const podeRegistrar = materias.length > 0;

  if (sequencia.melhorSequencia === 0) {
    return (
      <section aria-label="Sequência" className={cx("flex flex-col gap-4 rounded-3xl bg-background-secondary-default p-5 lg:flex-row lg:items-center lg:px-6 lg:py-5", className)}>
        <div className="flex min-w-0 flex-1 items-start gap-4 lg:items-center">
          <span aria-hidden="true" className="grid size-10 shrink-0 place-items-center rounded-xl bg-background-primary-default text-accent-500">
            <RiFireLine className="size-5" />
          </span>
          <div className="grid min-w-0 gap-0.5">
            <h2 className="text-headline-medium text-text-primary">Comece sua sequência</h2>
            <p className="text-body-regular text-text-secondary">Registre um estudo hoje para começar. Cada dia com pelo menos um registro conta.</p>
          </div>
        </div>
        <Button variant="secondary" leadingIcon={RiAddLine} disabled={!podeRegistrar} onClick={() => abrirRegistro()} className="shrink-0 self-start lg:self-auto">
          Registrar estudo
        </Button>
      </section>
    );
  }

  const melhor = sequencia.melhorSequencia === 1 ? "1 dia" : `${sequencia.melhorSequencia} dias`;
  const sufixo = sequencia.diasSeguidos === 1 ? "dia seguido" : "dias seguidos";

  return (
    <section aria-labelledby="h-sequencia" className={cx("grid gap-3 rounded-3xl bg-background-secondary-default p-5 lg:gap-4 lg:p-6", className)}>
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-1.5 lg:gap-2">
          <RiFireLine className="size-[18px] shrink-0 text-accent-500 lg:size-5" aria-hidden />
          <h2 id="h-sequencia" className="truncate text-headline-medium text-text-primary">
            Sequência
          </h2>
        </div>
        <p className="flex shrink-0 items-baseline gap-1 text-caption-1-regular text-text-secondary lg:text-body-regular">
          Melhor: <span className="text-caption-1-medium text-text-primary lg:text-body-medium">{melhor}</span>
        </p>
      </header>

      <div className="grid gap-3 lg:gap-4 xl:min-h-[172px] xl:grid-cols-[minmax(0,1fr)_598px] xl:grid-rows-[1fr_auto] xl:gap-x-6 xl:gap-y-4">
        <div className="flex min-w-0 flex-col gap-1 lg:gap-1.5 xl:col-start-1 xl:row-start-1">
          <p className="flex flex-wrap items-baseline gap-x-1.5 text-text-primary lg:gap-x-2">
            <span className="text-display-4-medium tabular-nums lg:text-display-1-medium">{sequencia.diasSeguidos}</span>
            {" "}
            <span className="text-headline-medium lg:text-title-2-medium">{sufixo}</span>
          </p>
          {sequencia.hojeConta ? (
            <p className="flex items-center gap-1.5 text-body-regular text-text-secondary">
              <RiCheckboxCircleFill className="size-4 shrink-0 text-status-lime-text" aria-hidden />
              Hoje já conta
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 text-body-regular text-text-secondary">
              <span className="inline-flex items-center gap-1.5">
                <RiTimeLine className="size-4 shrink-0" aria-hidden />
                Hoje ainda não conta
              </span>
              <Button variant="ghost" size="small" leadingIcon={RiAddLine} disabled={!podeRegistrar} onClick={() => abrirRegistro()}>
                Registrar estudo
              </Button>
            </div>
          )}
        </div>

        <div className="xl:col-start-2 xl:row-span-2 xl:row-start-1 xl:justify-self-end">
          <MapaDeCalor sequencia={sequencia} />
        </div>

        <div className="flex items-center gap-1.5 text-caption-1-medium text-text-secondary xl:col-start-1 xl:row-start-2 xl:self-end">
          <span>Menos</span>
          <span className="flex items-center gap-[3px] lg:gap-1" aria-hidden="true">
            {([0, 1, 2, 3, 4] as const).map((nivel) => (
              <span key={nivel} className={cx("size-2 rounded-[2px] lg:size-2.5", COR_DO_NIVEL[nivel])} />
            ))}
          </span>
          <span>Mais</span>
        </div>
      </div>
    </section>
  );
}
