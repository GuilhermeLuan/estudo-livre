import { RiArrowRightSLine, RiContrast2Line, RiDatabase2Line, RiUser3Line } from "@remixicon/react";
import Link from "next/link";
import { ConfiguracoesDoCronometro } from "@/app/configuracoes-do-cronometro";
import { ConfiguracoesMcp } from "@/app/configuracoes-mcp";
import { SeletorDeTema } from "@/app/tema";
import { obterConfiguracao, obterHome } from "@/casos-de-uso";
import { obterDb } from "@/db";
import { listarTokensMcp } from "@/mcp/tokens";
import { exigirUsuario } from "@/sessao";

export const dynamic = "force-dynamic";

const CARTAO = "grid max-w-[720px] gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-6";

function LinhaDeAtalho({ href, icone: Icone, titulo, descricao }: { href: string; icone: typeof RiDatabase2Line; titulo: string; descricao: string }) {
  return (
    <Link href={href} className="-mx-3 flex items-center gap-3 rounded-xl px-3 py-2.5 outline-none hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-border-focus-ring">
      <Icone className="size-5 shrink-0 text-foreground-icon-secondary" aria-hidden />
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-body-medium text-text-primary">{titulo}</span>
        <span className="text-body-2-regular text-text-secondary">{descricao}</span>
      </span>
      <RiArrowRightSLine className="size-5 shrink-0 text-foreground-icon-tertiary rtl:-scale-x-100" aria-hidden />
    </Link>
  );
}

/** As preferências da conta: Cronômetro, tema e os atalhos para Backup e, para admins, Usuários. */
export default async function PaginaDeConfiguracoes() {
  const usuarioLogado = await exigirUsuario();
  const [{ metaPadraoMinutos, descansoPadraoMinutos }, { usuario }, tokens] = await Promise.all([
    obterConfiguracao(obterDb(), usuarioLogado),
    obterHome(obterDb(), usuarioLogado),
    listarTokensMcp(obterDb(), usuarioLogado),
  ]);
  const tokensNaTela = tokens.map((t) => ({
    id: t.id,
    nome: t.nome,
    prefixo: t.prefixo,
    criadoEm: t.criadoEm.toISOString(),
    ultimoUsoEm: t.ultimoUsoEm?.toISOString() ?? null,
    revogadoEm: t.revogadoEm?.toISOString() ?? null,
  }));
  return (
    <section aria-labelledby="h-configuracoes" className="grid gap-5">
      <div className="grid gap-1">
        <h1 id="h-configuracoes" className="text-title-1-medium text-text-primary max-lg:sr-only">
          Configurações
        </h1>
        <p className="text-body-regular text-text-secondary">Preferências da sua conta</p>
      </div>
      <ConfiguracoesDoCronometro metaPadrao={metaPadraoMinutos} descansoPadrao={descansoPadraoMinutos} />
      <ConfiguracoesMcp tokens={tokensNaTela} />
      <section aria-labelledby="h-tema" className={CARTAO}>
        <div className="grid gap-1">
          <h2 id="h-tema" className="flex items-center gap-2 text-title-3-medium text-text-primary">
            <RiContrast2Line className="size-5 text-foreground-icon-secondary" aria-hidden />
            Tema
          </h2>
          <p className="text-body-2-regular text-text-secondary">Vale só para este aparelho. Sistema segue o modo claro ou escuro do aparelho.</p>
        </div>
        <div className="justify-self-start">
          <SeletorDeTema />
        </div>
      </section>
      <nav aria-label="Dados e conta" className={CARTAO}>
        <div className="grid gap-1">
          <LinhaDeAtalho href="/backup" icone={RiDatabase2Line} titulo="Backup" descricao="Exporte ou importe seus ciclos, registros e revisões." />
          {usuario.admin && <LinhaDeAtalho href="/usuarios" icone={RiUser3Line} titulo="Usuários" descricao="Veja as contas e redefina senhas." />}
        </div>
      </nav>
    </section>
  );
}
