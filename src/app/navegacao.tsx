"use client";

import {
  RiAddLine,
  RiArchiveLine,
  RiBarChartBoxLine,
  RiFlag2Line,
  RiFileListLine,
  RiHome5Line,
  RiLogoutBoxRLine,
  RiRefreshLine,
  RiSettings4Line,
  RiSidebarFoldLine,
  RiSidebarUnfoldLine,
} from "@remixicon/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Avatar } from "@/components/base/avatar/avatar";
import { Chip } from "@/components/base/badges/chip";
import { Counter } from "@/components/base/badges/counter";
import { Dropdown, DropdownDivider, DropdownGroup, DropdownItem, DropdownPopover, DropdownTrigger } from "@/components/base/dropdown/dropdown";
import { MENU_ITEM_COMPACT, MENU_POPOVER_COMPACT } from "@/components/base/dropdown/menu-styles";
import { ScrollFade, useScrollFade } from "@/components/foundations/scroll-fade/scroll-fade";
import { cx } from "@/utils/cx";
import { sair } from "./acoes-conta";
import { CartaoDoCronometro, useCronometro } from "./cronometro";
import { IconeDaMarca } from "./marca";

export type DadosDoMenu = {
  usuario: { nome: string; email: string; admin: boolean };
  ciclos: { id: string; nome: string }[];
  /** Quantos Ciclos arquivados; o item "Arquivados" mostra o Counter só quando há. */
  arquivados: number;
  /** O total de Revisões vencidas de todos os Ciclos ativos; o item "Revisões" mostra o Counter só quando há. */
  revisoes?: number;
};

const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");

const ativoEm = (caminho: string, href: string) => caminho === href || (href !== "/" && caminho.startsWith(`${href}/`));

/** O item da Sidebar: selecionado, ganha o gradiente do botão primário e `aria-current="page"`. */
function ItemDeNavegacao({ href, selecionado, icone: Icone, contador, titulo, children }: { href: string; selecionado: boolean; icone: typeof RiHome5Line; contador?: number; titulo?: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={selecionado ? "page" : undefined}
      title={titulo ?? (typeof children === "string" ? children : undefined)}
      className={cx(
        "button-press-motion relative flex h-9 items-center gap-2 rounded-xl px-2 text-body-medium group-data-recolhida/sidebar:justify-center outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring",
        selecionado ? "bg-button-primary text-text-white shadow-xs" : "text-text-secondary hover:bg-background-secondary-hover",
      )}
    >
      <Icone className="size-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate group-data-recolhida/sidebar:sr-only">{children}</span>
      {!!contador && <Counter color={selecionado ? "primary" : "neutral"} className="group-data-recolhida/sidebar:absolute group-data-recolhida/sidebar:-end-1 group-data-recolhida/sidebar:-top-1">{contador}</Counter>}
    </Link>
  );
}

/** O cartão de quem está logado; abre o menu com Sair. */
function CartaoDoUsuario({ usuario }: Pick<DadosDoMenu, "usuario">) {
  return (
    <Dropdown>
      <DropdownTrigger className="flex w-full items-center gap-2 rounded-xl bg-background-secondary-hover p-2 text-start group-data-recolhida/sidebar:justify-center group-data-recolhida/sidebar:bg-transparent group-data-recolhida/sidebar:p-0" aria-label="Conta">
        <Avatar size="md" color="blue" initials={iniciais(usuario.nome)} />
        <span className="grid min-w-0 flex-1 group-data-recolhida/sidebar:hidden">
          <span className="truncate text-body-medium text-text-primary">{usuario.nome}</span>
          <span className="truncate text-caption-1-regular text-text-secondary">{usuario.email}</span>
        </span>
        {usuario.admin && (
          <Chip variant="caption" color="blue" className="group-data-recolhida/sidebar:hidden">
            Admin
          </Chip>
        )}
      </DropdownTrigger>
      <DropdownPopover aria-label="Conta" placement="top start" className={cx("w-(--trigger-width) min-w-40", MENU_POPOVER_COMPACT)}>
        <DropdownItem className={cx(MENU_ITEM_COMPACT, "text-body-medium")} onSelect={() => void sair()}>
          <RiLogoutBoxRLine className="size-4 shrink-0 text-foreground-icon-secondary" aria-hidden />
          Sair
        </DropdownItem>
      </DropdownPopover>
    </Dropdown>
  );
}

/**
 * A Sidebar do computador (≥ 1024px). Recolhida, vira uma faixa de ícones; a escolha fica no cookie `sidebar`
 * para a página já chegar do servidor no tamanho certo. O `<main>` acompanha pelo `peer-data-recolhida`.
 */
export function Sidebar({ usuario, ciclos, arquivados, revisoes, recolhidaInicial = false }: DadosDoMenu & { recolhidaInicial?: boolean }) {
  const caminho = usePathname();
  const [recolhida, setRecolhida] = useState(recolhidaInicial);
  const rolagem = useScrollFade();
  function alternar() {
    document.cookie = `sidebar=${recolhida ? "" : "recolhida"}; path=/; max-age=31536000; samesite=lax`;
    setRecolhida(!recolhida);
  }
  const IconeDoBotao = recolhida ? RiSidebarUnfoldLine : RiSidebarFoldLine;
  return (
    <aside
      aria-label="Navegação"
      data-recolhida={recolhida || undefined}
      className={cx(
        "peer group/sidebar fixed top-3 bottom-3 left-3 z-30 hidden flex-col gap-1 overflow-x-hidden overflow-y-auto rounded-3xl border border-separator-border bg-background-secondary-default p-3 lg:flex",
        recolhida ? "w-[72px]" : "w-[260px]",
      )}
    >
      <div className={cx("mb-2 flex shrink-0 items-center gap-2", recolhida && "flex-col")}>
        <Link href="/" title="Estudo Livre" className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-1 py-1.5 text-headline-medium text-text-primary outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring">
          <IconeDaMarca className="size-8 shrink-0 rounded-lg" />
          <span className={cx("truncate", recolhida && "sr-only")}>Estudo Livre</span>
        </Link>
        <button
          type="button"
          onClick={alternar}
          aria-expanded={!recolhida}
          aria-label={recolhida ? "Expandir menu" : "Recolher menu"}
          title={recolhida ? "Expandir menu" : "Recolher menu"}
          className="grid size-8 shrink-0 place-items-center rounded-lg text-foreground-icon-secondary outline-none hover:bg-background-secondary-hover hover:text-foreground-icon-primary focus-visible:ring-2 focus-visible:ring-border-focus-ring"
        >
          <IconeDoBotao className="size-5" aria-hidden />
        </button>
      </div>
      {/* Só os links rolam. A altura mínima deixa a Sidebar inteira rolar se nem o Cronômetro couber na janela.
          O p-1 compensado pelo -m-1 abre espaço para o anel de foco e os selos. */}
      <div className="relative -m-1 flex min-h-32 flex-1 flex-col">
        <div onScroll={rolagem.onScroll} className={cx("min-h-0 flex-1 overflow-x-hidden overflow-y-auto p-1", recolhida ? "[scrollbar-width:none]" : "[scrollbar-width:thin]")}>
          <nav aria-label="Principal" className="grid grid-cols-[minmax(0,1fr)] gap-1">
            <ItemDeNavegacao href="/" selecionado={caminho === "/"} icone={RiHome5Line}>
              Hoje
            </ItemDeNavegacao>
            <ItemDeNavegacao href="/revisoes" selecionado={ativoEm(caminho, "/revisoes")} icone={RiRefreshLine} contador={revisoes}>
              Revisões
            </ItemDeNavegacao>
            <ItemDeNavegacao href="/registros" selecionado={ativoEm(caminho, "/registros")} icone={RiFileListLine}>
              Registros
            </ItemDeNavegacao>
            <ItemDeNavegacao href="/estatisticas" selecionado={ativoEm(caminho, "/estatisticas")} icone={RiBarChartBoxLine}>
              Estatísticas
            </ItemDeNavegacao>
          </nav>
          <nav aria-label="Ciclos" className="mt-3 grid grid-cols-[minmax(0,1fr)] gap-1">
            <div className={cx("flex items-center justify-between px-2 text-body-regular text-text-tertiary", recolhida && "justify-center border-t border-separator-border px-0 pt-3")}>
              <span className={cx(recolhida && "sr-only")}>Ciclos</span>
              <Link href="/ciclos/novo" aria-label="Novo ciclo" title="Novo ciclo" className="grid size-6 place-items-center rounded-md hover:bg-background-secondary-hover">
                <RiAddLine className="size-4" aria-hidden />
              </Link>
            </div>
            {ciclos.map((c) => (
              <ItemDeNavegacao key={c.id} href={`/ciclos/${c.id}`} selecionado={caminho === `/ciclos/${c.id}`} icone={RiFlag2Line} titulo={c.nome}>
                {c.nome}
              </ItemDeNavegacao>
            ))}
            <ItemDeNavegacao href="/ciclos/arquivados" selecionado={caminho === "/ciclos/arquivados"} icone={RiArchiveLine} contador={arquivados}>
              Arquivados
            </ItemDeNavegacao>
          </nav>
        </div>
        <ScrollFade progress={rolagem.progress} surfaceClassName="from-background-secondary-default" />
      </div>
      <div className="grid shrink-0 gap-2 pt-3">
        <CartaoDoCronometro variante={recolhida ? "mini" : "cartao"} />
        <nav aria-label="Conta" className="grid grid-cols-[minmax(0,1fr)] gap-1">
          <ItemDeNavegacao href="/configuracoes" selecionado={["/configuracoes", "/backup", "/usuarios"].some((h) => ativoEm(caminho, h))} icone={RiSettings4Line}>
            Configurações
          </ItemDeNavegacao>
        </nav>
        <CartaoDoUsuario usuario={usuario} />
      </div>
    </aside>
  );
}

const TITULOS: Record<string, string> = { "/": "Hoje", "/revisoes": "Revisões", "/registros": "Registros", "/estatisticas": "Estatísticas", "/ciclos/arquivados": "Arquivados", "/backup": "Backup", "/usuarios": "Usuários", "/configuracoes": "Configurações" };

/** O topo do celular (< 1024px): a marca, o título da rota e o avatar que abre o menu. */
export function CabecalhoMovel({ usuario, ciclos, arquivados }: DadosDoMenu) {
  const caminho = usePathname();
  const router = useRouter();
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 bg-background-full px-4 py-3 lg:hidden">
      <IconeDaMarca className="size-8 rounded-lg" />
      <span className="flex-1 text-title-3-medium text-text-primary">{TITULOS[caminho] ?? "Estudo Livre"}</span>
      <Dropdown>
        <DropdownTrigger className="rounded-full" aria-label="Menu da conta">
          <Avatar size="lg" color="blue" initials={iniciais(usuario.nome)} />
        </DropdownTrigger>
        <DropdownPopover aria-label="Menu da conta" placement="bottom end" dialogClassName="p-1">
          <DropdownGroup label="Ciclos">
            {ciclos.map((c) => (
              <DropdownItem key={c.id} onSelect={() => router.push(`/ciclos/${c.id}`)} selected={caminho === `/ciclos/${c.id}`}>
                {c.nome}
              </DropdownItem>
            ))}
            <DropdownItem onSelect={() => router.push("/ciclos/novo")}>Novo ciclo</DropdownItem>
            <DropdownItem onSelect={() => router.push("/ciclos/arquivados")} selected={caminho === "/ciclos/arquivados"}>
              {arquivados ? `Arquivados (${arquivados})` : "Arquivados"}
            </DropdownItem>
          </DropdownGroup>
          <DropdownDivider />
          <DropdownItem onSelect={() => router.push("/configuracoes")} selected={caminho === "/configuracoes"}>
            Configurações
          </DropdownItem>
          <DropdownDivider />
          <DropdownItem onSelect={() => void sair()}>Sair</DropdownItem>
        </DropdownPopover>
      </Dropdown>
    </header>
  );
}

/** A faixa do Cronômetro acima da barra de abas, nas rotas em que a Hoje não mostra o card grande. */
export function FaixaMovelDoCronometro() {
  const caminho = usePathname();
  const { ativo, descanso } = useCronometro();
  if (caminho === "/") return null;
  return (
    <>
      {/* O fim da página já reserva espaço para uma faixa; com as duas, falta o da segunda. */}
      {ativo && descanso && <div aria-hidden className="h-12 lg:hidden" />}
      <div className="fixed inset-x-3 bottom-[88px] z-30 lg:hidden">
        <CartaoDoCronometro variante="faixa" />
      </div>
    </>
  );
}

function Aba({ href, selecionada, icone: Icone, children }: { href: string; selecionada: boolean; icone: typeof RiHome5Line; children: ReactNode }) {
  return (
    <Link href={href} aria-current={selecionada ? "page" : undefined} className={cx("button-press-motion grid flex-1 justify-items-center gap-0.5 py-1 text-caption-1-medium", selecionada ? "text-text-link" : "text-text-secondary")}>
      <Icone className="size-6" aria-hidden />
      {children}
    </Link>
  );
}

/** A barra de abas do celular: Hoje, Revisões e Registros, o "+" central que registra estudo e Estatísticas. */
export function BarraDeAbas() {
  const caminho = usePathname();
  const { abrirRegistro, materias } = useCronometro();
  return (
    <nav aria-label="Principal (celular)" className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around border-t border-separator-border bg-background-full px-6 pt-2 pb-[max(env(safe-area-inset-bottom),12px)] lg:hidden">
      <Aba href="/" selecionada={caminho === "/"} icone={RiHome5Line}>
        Hoje
      </Aba>
      <Aba href="/revisoes" selecionada={ativoEm(caminho, "/revisoes")} icone={RiRefreshLine}>
        Revisões
      </Aba>
      <Aba href="/registros" selecionada={ativoEm(caminho, "/registros")} icone={RiFileListLine}>
        Registros
      </Aba>
      <button
        type="button"
        aria-label="Registrar estudo"
        disabled={materias.length === 0}
        onClick={() => abrirRegistro()}
        className="button-press-motion -mt-6 grid size-14 place-items-center rounded-2xl bg-button-primary text-text-white shadow-md outline-none focus-visible:ring-2 focus-visible:ring-border-focus-ring disabled:opacity-50"
      >
        <RiAddLine className="size-7" aria-hidden />
      </button>
      <Aba href="/estatisticas" selecionada={ativoEm(caminho, "/estatisticas")} icone={RiBarChartBoxLine}>
        Estatísticas
      </Aba>
    </nav>
  );
}
