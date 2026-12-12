"use client";

import { useEffect, useState } from "react";

export type Fase = "entrando" | "saindo" | undefined;

/** Acima disso a lista trocou inteira (filtro, "Carregar mais"): entra sem animação. */
const MAXIMO_ANIMADO = 3;

/**
 * Marca os itens que acabaram de entrar e mantém por um instante os que saíram, no lugar de antes,
 * para a lista animar a criação e a exclusão. As classes ficam em `globals.css` (`animate-item-*`).
 */
export function useListaAnimada<T extends { id: string }>(itens: T[]): { item: T; fase: Fase }[] {
  const [anterior, setAnterior] = useState(itens);
  const [entrando, setEntrando] = useState<Set<string>>(() => new Set());
  const [saindo, setSaindo] = useState<{ item: T; indice: number }[]>([]);

  // Ajuste durante a renderização (padrão do React para estado derivado de props).
  if (itens !== anterior) {
    setAnterior(itens);
    const atuais = new Set(itens.map((i) => i.id));
    const antes = new Set(anterior.map((i) => i.id));
    const novos = itens.filter((i) => !antes.has(i.id)).map((i) => i.id);
    const removidos = anterior.flatMap((item, indice) => (atuais.has(item.id) ? [] : [{ item, indice }]));
    const animar = novos.length + removidos.length <= MAXIMO_ANIMADO;
    setEntrando(new Set(animar ? novos : []));
    setSaindo(animar ? removidos : []);
  }

  useEffect(() => {
    if (!entrando.size && !saindo.length) return;
    const t = setTimeout(() => {
      setEntrando(new Set());
      setSaindo([]);
    }, 320);
    return () => clearTimeout(t);
  }, [entrando, saindo]);

  const resultado: { item: T; fase: Fase }[] = itens.map((item) => ({ item, fase: entrando.has(item.id) ? "entrando" : undefined }));
  for (const { item, indice } of saindo) resultado.splice(Math.min(indice, resultado.length), 0, { item, fase: "saindo" });
  return resultado;
}
