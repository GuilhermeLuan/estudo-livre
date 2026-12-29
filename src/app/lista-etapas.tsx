"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { RiDraggable, RiMore2Fill } from "@remixicon/react";
import { useEffect, useState, useTransition } from "react";
import { Chip, type ChipColor } from "@/components/base/badges/chip";
import { Dropdown, DropdownDivider, DropdownItem, DropdownPopover, DropdownTrigger } from "@/components/base/dropdown/dropdown";
import { AlertDialog, Modal, ModalHeader } from "@/components/base/modal/modal";
import type { MateriaCopiavel } from "@/casos-de-uso";
import { ProgressTrack } from "@/components/base/progress/progress";
import { concluida } from "@/dominio";
import { cx } from "@/utils/cx";
import { excluirEtapa, moverEtapa, salvarEtapa } from "./acoes-ciclos";
import { Aviso } from "./aviso";
import { FormularioNome } from "./formulario-ciclo";
import { faltaDaEtapa, situacaoDaEtapa, tempoHM } from "./formato";
import { AdicionarEtapa } from "./dialogos-do-ciclo";
import { useCronometro } from "./cronometro";
import { type Fase, useListaAnimada } from "./lista-animada";

export type EtapaItem = { id: string; materiaId: string; nome: string; cargaMinutos: number; feitoMinutos: number; extraMinutos: number };

const COR_DA_SITUACAO: Record<string, ChipColor> = {
  "Concluída": "lime",
  "Próxima etapa": "blue",
  "Em andamento": "neutral",
  "Não iniciada": "neutral",
};
const corDaSituacao = (situacao: string): ChipColor => COR_DA_SITUACAO[situacao] ?? "purple";

// Ao soltar, a etapa assenta no lugar com ease-out forte em vez do padrão do dnd-kit.
const ASSENTAR = { duration: 200, easing: "cubic-bezier(0.23, 1, 0.32, 1)" };

function Linha({ etapa, posicao, proxima, somenteLeitura, fase, aoEditar, aoRemover }: { etapa: EtapaItem; posicao: number; proxima: boolean; somenteLeitura: boolean; fase: Fase; aoEditar: () => void; aoRemover: () => void }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: etapa.id, transition: ASSENTAR });
  const percentual = Math.min(100, Math.round((etapa.feitoMinutos / etapa.cargaMinutos) * 100));
  // Só comemora quando a etapa chega a 100% com a página aberta, não ao carregar uma já concluída.
  const [percentualAnterior, setPercentualAnterior] = useState(percentual);
  const [acabouDeConcluir, setAcabouDeConcluir] = useState(false);
  if (percentual !== percentualAnterior) {
    setPercentualAnterior(percentual);
    setAcabouDeConcluir(percentual === 100);
  }
  const situacao = situacaoDaEtapa(etapa, { proxima, extraMinutos: etapa.extraMinutos });
  const { ativo, iniciar, abrirRegistro } = useCronometro();
  const [menuAberto, setMenuAberto] = useState(false);
  const fechandoMenu = (acao: () => void) => () => {
    setMenuAberto(false);
    acao();
  };
  return (
    <li
      ref={setNodeRef}
      // Erguida no arrasto: um leve aumento junto da sombra mostra que a etapa saiu da lista.
      style={{ transform: CSS.Transform.toString(transform && isDragging ? { ...transform, scaleX: 1.02, scaleY: 1.02 } : transform), transition }}
      inert={fase === "saindo"}
      className={cx(
        proxima && "bg-pill-tab-blue-selected-background",
        isDragging && "relative z-10 rounded-xl bg-background-primary-default shadow-md",
        fase === "entrando" && "animate-item-entrando",
        fase === "saindo" && "animate-item-saindo",
      )}
    >
      <div className="grid grid-cols-[auto_28px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-3 py-3 @max-2xl:grid-rows-[auto_auto] @2xl:grid-cols-[28px_28px_minmax(0,5fr)_48px_minmax(72px,2fr)_40px_48px_104px_32px]">
      {somenteLeitura ? <span className="size-7" /> : <button
        ref={setActivatorNodeRef}
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Reordenar ${etapa.nome}. Posição ${posicao}. Use espaço e as setas para mover.`}
        className="grid size-7 cursor-grab max-lg:-m-1 max-lg:size-9 touch-none place-items-center rounded-md text-foreground-icon-tertiary outline-none hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring active:cursor-grabbing"
      >
        <RiDraggable className="size-4" aria-hidden />
      </button>}
      <span className="grid size-6 place-items-center rounded-md bg-background-secondary-default text-caption-1-medium text-text-secondary">{posicao}</span>
      {/* Na linha estreita, o Chip da Próxima etapa fica ao lado da Matéria ou, sem 150px para ela, desce uma linha. */}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="min-w-0 flex-1 basis-[150px] truncate text-body-medium text-text-primary">{etapa.nome}</span>
        {situacao === "Próxima etapa" && (
          <Chip variant="caption" color={corDaSituacao(situacao)} className="@max-md:mb-1 @2xl:hidden">
            {situacao}
          </Chip>
        )}
      </div>
      <span className="text-body-regular text-text-secondary tabular-nums @max-2xl:hidden">{tempoHM(etapa.cargaMinutos)}</span>
      {/* Na linha estreita, a barra e o tempo que falta dividem a segunda linha; `h-1` mantém a altura que ela tem só com a barra. */}
      <div className="contents @max-2xl:col-start-3 @max-2xl:row-start-2 @max-2xl:flex @max-2xl:h-1 @max-2xl:items-center @max-2xl:gap-3">
        <ProgressTrack percentage={percentual} size="sm" className={cx(percentual === 100 ? "text-chart-2" : "text-accent-500", "@max-2xl:flex-1")} />
        <span className="text-body-regular text-text-secondary tabular-nums @max-2xl:hidden">{percentual}%</span>
        <span className="text-body-regular whitespace-nowrap text-text-secondary tabular-nums @max-2xl:text-caption-1-regular">
          {concluida(etapa) ? <span className="@2xl:hidden">{situacao}</span> : <span className="@2xl:sr-only">Faltam </span>}
          <span className={cx(concluida(etapa) && "@max-2xl:hidden")}>{faltaDaEtapa(etapa)}</span>
        </span>
      </div>
      <Chip variant="caption" color={corDaSituacao(situacao)} className={cx("justify-self-start @max-2xl:hidden", acabouDeConcluir && "animate-concluir")}>
        {situacao}
      </Chip>
      {somenteLeitura ? <span className="size-8" /> : <Dropdown isOpen={menuAberto} onOpenChange={setMenuAberto}>
        <DropdownTrigger className="grid size-8 place-items-center rounded-lg max-lg:-m-0.5 max-lg:size-9 text-foreground-icon-secondary hover:bg-background-secondary-hover" aria-label={`Ações de ${etapa.nome}`}>
          <RiMore2Fill className="size-5" aria-hidden />
        </DropdownTrigger>
        <DropdownPopover aria-label={`Ações de ${etapa.nome}`} placement="bottom end">
          {/* Qualquer etapa pode ser estudada fora da ordem: a Próxima etapa é só uma sugestão. */}
          <DropdownItem disabled={!!ativo} onSelect={fechandoMenu(() => iniciar(etapa))}>Iniciar</DropdownItem>
          <DropdownItem onSelect={fechandoMenu(() => abrirRegistro(etapa.materiaId))}>Registrar</DropdownItem>
          <DropdownDivider />
          <DropdownItem onSelect={fechandoMenu(aoEditar)}>Editar</DropdownItem>
          <DropdownItem onSelect={fechandoMenu(aoRemover)}>Remover etapa</DropdownItem>
        </DropdownPopover>
      </Dropdown>}
      </div>
    </li>
  );
}

/** `somenteLeitura` (Ciclo arquivado) tira a ordenação e o menu de cada Etapa. */
export function ListaEtapas({ cicloId, etapas, proximaId, somenteLeitura = false, copiaveis = [] }: { cicloId: string; etapas: EtapaItem[]; proximaId?: string; somenteLeitura?: boolean; copiaveis?: MateriaCopiavel[] }) {
  const [itens, setItens] = useState(etapas);
  const [erro, setErro] = useState<string>();
  const [aviso, setAviso] = useState<string | null>(null);
  const [editando, setEditando] = useState<EtapaItem | null>(null);
  const [removendo, setRemovendo] = useState<EtapaItem | null>(null);
  const [, iniciar] = useTransition();
  useEffect(() => setItens(etapas), [etapas]);
  const linhas = useListaAnimada(itens);

  const sensores = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function aoSoltar({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;
    const anteriores = itens;
    const novos = arrayMove(itens, itens.findIndex((e) => e.id === active.id), itens.findIndex((e) => e.id === over.id));
    setItens(novos);
    setErro(undefined);
    iniciar(async () => {
      const estado = await moverEtapa(cicloId, novos.map((e) => e.id));
      if (estado.erro) {
        setItens(anteriores);
        setErro(estado.erro);
      }
    });
  }

  if (itens.length === 0)
    return (
      <div className="grid justify-items-start gap-3 rounded-3xl bg-background-secondary-default p-6">
        <p className="text-body-regular text-text-secondary">Nenhuma etapa ainda. Adicione a primeira, com a matéria e as horas dela nesta etapa.</p>
        {!somenteLeitura && <AdicionarEtapa cicloId={cicloId} copiaveis={copiaveis} />}
      </div>
    );

  return (
    <div className="@container overflow-hidden rounded-3xl border border-border-table bg-background-primary-default">
      <div className="grid grid-cols-[28px_28px_minmax(0,5fr)_48px_minmax(72px,2fr)_40px_48px_104px_32px] gap-x-3 border-b border-border-table px-3 py-2.5 text-caption-1-regular text-text-secondary @max-2xl:hidden" aria-hidden>
        <span />
        <span>#</span>
        <span>Matéria</span>
        <span>Carga</span>
        <span>Progresso</span>
        <span />
        <span>Faltam</span>
        <span>Situação</span>
        <span />
      </div>
      {/* Sem id, o dnd-kit numera por contador, que difere entre servidor e navegador. */}
      <DndContext id={`etapas-${cicloId}`} sensors={sensores} collisionDetection={closestCenter} modifiers={[restrictToVerticalAxis, restrictToParentElement]} onDragEnd={aoSoltar}>
        <SortableContext items={itens.map((e) => e.id)} strategy={verticalListSortingStrategy}>
          <ol className="divide-y divide-border-table">
            {linhas.map(({ item: e, fase }, i) => (
              <Linha key={e.id} etapa={e} posicao={fase === "saindo" ? i + 1 : itens.indexOf(e) + 1} proxima={e.id === proximaId} somenteLeitura={somenteLeitura} fase={fase} aoEditar={() => setEditando(e)} aoRemover={() => setRemovendo(e)} />
            ))}
          </ol>
        </SortableContext>
      </DndContext>
      {erro && (
        <p role="alert" className="px-4 py-3 text-body-regular text-text-error-primary">
          {erro}
        </p>
      )}

      <Modal isOpen={!!editando} onOpenChange={(aberto) => !aberto && setEditando(null)} size="sm" aria-label="Editar etapa">
        {editando && (
          <>
            <ModalHeader title="Editar etapa" closeLabel="Fechar" />
            <FormularioNome emModal acao={async (anterior, dados) => {
              const estado = await salvarEtapa(editando.id, anterior, dados);
              if (estado.aviso) setAviso(estado.aviso);
              return estado;
            }} botao="Salvar etapa" nome={editando.nome} horas={editando.cargaMinutos / 60} comCarga rotuloNome="Nome da matéria" />
          </>
        )}
      </Modal>
      <AlertDialog
        isOpen={!!removendo}
        onOpenChange={(aberto) => !aberto && setRemovendo(null)}
        title="Remover etapa?"
        description={removendo ? `A etapa ${removendo.nome} sai do ciclo. Os registros de estudo continuam guardados.` : undefined}
        confirmLabel="Remover etapa"
        cancelLabel="Cancelar"
        onConfirm={async () => {
          const estado = removendo ? await excluirEtapa(removendo.id) : {};
          if (estado.erro) setErro(estado.erro);
          if (estado.aviso) setAviso(estado.aviso);
        }}
      />
      <Aviso texto={aviso} aoSumir={() => setAviso(null)} />
    </div>
  );
}
