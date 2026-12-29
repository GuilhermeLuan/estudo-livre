"use client";

import { useEffect, useState } from "react";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";

declare global {
  interface Window {
    aplicarTema?: () => void;
  }
}

type Escolha = "claro" | "escuro" | "sistema";

function lerEscolha(): Escolha {
  try {
    const guardado = localStorage.getItem("tema");
    return guardado === "claro" || guardado === "escuro" ? guardado : "sistema";
  } catch {
    return "sistema";
  }
}

/** Claro, Escuro ou Sistema: Sistema apaga a escolha guardada e volta a seguir o aparelho. */
export function SeletorDeTema() {
  const [escolha, setEscolha] = useState<Escolha>("sistema");
  useEffect(() => setEscolha(lerEscolha()), []);

  function escolher(nova: Escolha) {
    try {
      if (nova === "sistema") localStorage.removeItem("tema");
      else localStorage.setItem("tema", nova);
    } catch {}
    window.aplicarTema?.();
    setEscolha(nova);
  }

  return (
    <SegmentedControl aria-label="Tema" selectedKeys={[escolha]} onSelectionChange={(chaves) => escolher([...chaves][0] as Escolha)}>
      <SegmentedControlItem id="claro">Claro</SegmentedControlItem>
      <SegmentedControlItem id="escuro">Escuro</SegmentedControlItem>
      <SegmentedControlItem id="sistema">Sistema</SegmentedControlItem>
    </SegmentedControl>
  );
}
