"use client";

import { RiArrowDownSLine, RiCheckLine, RiPlayFill, RiSettings4Line, RiTimeLine, RiTimerLine } from "@remixicon/react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Chip } from "@/components/base/badges/chip";
import { Button, buttonStyles } from "@/components/base/buttons/button";
import { Dropdown, DropdownDivider, DropdownGroup, DropdownItem, DropdownPopover, DropdownTrigger } from "@/components/base/dropdown/dropdown";
import { METAS_DO_POMODORO } from "@/dominio";
import { cx } from "@/utils/cx";
import { CRONOMETRO_EXISTENTE, type MateriaParaIniciar, nomeDoModo, useCronometro } from "./cronometro";

const MODOS: (number | null)[] = [null, ...METAS_DO_POMODORO];

type Props = {
  materia: MateriaParaIniciar;
  variant?: "primary" | "secondary";
  /** O texto do botão; sem ele, o botão mostra só o ▶ (o celular, por exemplo). */
  children?: ReactNode;
  icone?: typeof RiPlayFill;
  className?: string;
  "aria-label"?: string;
};

/**
 * "Iniciar" com a seta ao lado: o clique usa o modo padrão das Configurações; a seta escolhe
 * Livre ou Pomodoro só desta vez e leva a "Mudar o padrão".
 */
export function BotaoIniciar({ materia, variant = "primary", children, icone = RiPlayFill, className, "aria-label": ariaLabel }: Props) {
  const { ativo, iniciar, pendente, metaPadrao } = useCronometro();
  // aria-disabled, e não disabled: depois de iniciar, o foco do teclado continua no botão.
  const bloqueado = pendente || !!ativo;
  const [aberto, setAberto] = useState(false);
  const router = useRouter();
  const escolher = (meta: number | null) => {
    setAberto(false);
    iniciar(materia, meta);
  };
  return (
    <div className={cx("inline-flex gap-0.5", className)}>
      <Button variant={variant} leadingIcon={icone} aria-disabled={bloqueado || undefined} title={ativo ? CRONOMETRO_EXISTENTE : undefined} aria-label={ariaLabel} onClick={() => !bloqueado && iniciar(materia)}>
        {children}
      </Button>
      <Dropdown isOpen={aberto} onOpenChange={(abrir) => setAberto(abrir && !bloqueado)}>
        <DropdownTrigger
          aria-disabled={bloqueado || undefined}
          aria-label={`Escolher o modo para iniciar ${materia.nome}`}
          className={cx(buttonStyles.base, buttonStyles.size.medium, buttonStyles.variant[variant], "w-7 px-0 aria-disabled:opacity-50")}
        >
          <RiArrowDownSLine className={buttonStyles.icon.medium} aria-hidden />
        </DropdownTrigger>
        <DropdownPopover aria-label="Modo do cronômetro" placement="bottom end" className="w-[320px]">
          <DropdownGroup label={`Iniciar ${materia.nome} como`}>
            {MODOS.map((meta) => (
              <DropdownItem key={meta ?? "livre"} selected={meta === metaPadrao} onSelect={() => escolher(meta)}>
                {meta ? <RiTimeLine className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden /> : <RiTimerLine className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />}
                <span className="grid min-w-0 flex-1 text-start">
                  <span className="whitespace-nowrap text-body-medium text-text-primary">{nomeDoModo(meta)}</span>
                  <span className="text-caption-1-medium text-text-secondary">{meta ? `Avisa aos ${meta} min` : "Conta até você parar"}</span>
                </span>
                {meta === metaPadrao && (
                  <>
                    <Chip variant="caption" color="neutral">
                      Padrão
                    </Chip>
                    <RiCheckLine className="size-5 shrink-0 text-accent-600" aria-hidden />
                  </>
                )}
              </DropdownItem>
            ))}
          </DropdownGroup>
          <DropdownDivider />
          <DropdownItem
            onSelect={() => {
              setAberto(false);
              router.push("/configuracoes");
            }}
          >
            <RiSettings4Line className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
            <span className="text-body-medium text-text-primary">Mudar o padrão</span>
          </DropdownItem>
        </DropdownPopover>
      </Dropdown>
    </div>
  );
}
