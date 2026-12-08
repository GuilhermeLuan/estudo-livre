"use client";

import { RiAddLine, RiTimerLine } from "@remixicon/react";
import { Button } from "@/components/base/buttons/button";
import { BotaoIniciar } from "./botao-iniciar";
import { nomeDoModo, useCronometro } from "./cronometro";

/** Os botões do topo da Hoje no computador: iniciar o Cronômetro na Próxima etapa e registrar estudo. */
export function AcoesDaHoje({ proxima }: { proxima: { materiaId: string; nome: string } | null }) {
  const { abrirRegistro, materias, metaPadrao } = useCronometro();
  return (
    <div className="flex gap-3 max-lg:hidden">
      {proxima && (
        <BotaoIniciar materia={proxima} variant="secondary" icone={RiTimerLine}>
          {metaPadrao ? `Iniciar ${nomeDoModo(metaPadrao).toLowerCase()}` : "Iniciar cronômetro"}
        </BotaoIniciar>
      )}
      <Button leadingIcon={RiAddLine} disabled={materias.length === 0} onClick={() => abrirRegistro()}>
        Registrar estudo
      </Button>
    </div>
  );
}

/** "Registrar estudo" avulso, para os estados vazios. */
export function BotaoRegistrarEstudo() {
  const { abrirRegistro, materias } = useCronometro();
  return (
    <Button leadingIcon={RiAddLine} disabled={materias.length === 0} onClick={() => abrirRegistro()}>
      Registrar estudo
    </Button>
  );
}
