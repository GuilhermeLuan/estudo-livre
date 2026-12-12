"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cx } from "@/utils/cx";

/** Aviso passageiro no topo: some sozinho e confirma a ação com o mesmo verbo do botão. */
export function Aviso({ texto, aoSumir }: { texto: string | null; aoSumir: () => void }) {
  // O callback vive num ref: re-renders do pai não reiniciam a contagem dos 5s.
  const sumir = useRef(aoSumir);
  useEffect(() => {
    sumir.current = aoSumir;
  });

  useEffect(() => {
    if (!texto) return;
    const t = setTimeout(() => sumir.current(), 5000);
    return () => clearTimeout(t);
  }, [texto]);

  // O último texto fica na tela enquanto o Aviso sobe e some, depois de `texto` virar null.
  const [visivel, setVisivel] = useState(texto);
  if (texto && texto !== visivel) setVisivel(texto);
  const saindo = !texto && !!visivel;
  useEffect(() => {
    if (!saindo) return;
    const t = setTimeout(() => setVisivel(null), 200);
    return () => clearTimeout(t);
  }, [saindo]);

  if (!visivel) return null;
  return createPortal(
    <div
      role="status"
      className={cx(
        "fixed top-4 left-1/2 z-110 max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-xl border border-separator-border bg-background-primary-default px-4 py-2.5 text-body-medium text-text-primary shadow-md",
        // Entra e sai pelo topo, o mesmo lado: a saída é mais rápida que a entrada.
        "transition-[translate,opacity] duration-400 ease-[ease] starting:opacity-0 motion-safe:starting:-translate-y-[150%]",
        saindo && "opacity-0 duration-200 ease-out motion-safe:-translate-y-[150%]",
      )}
    >
      {visivel}
    </div>,
    document.body,
  );
}
