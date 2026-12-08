import { ConfiguracoesDoCronometro } from "@/app/configuracoes-do-cronometro";
import { obterConfiguracao } from "@/casos-de-uso";
import { obterDb } from "@/db";
import { exigirUsuario } from "@/sessao";

export const dynamic = "force-dynamic";

/** As preferências da conta; por enquanto, só as do Cronômetro. */
export default async function PaginaDeConfiguracoes() {
  const { metaPadraoMinutos } = await obterConfiguracao(obterDb(), await exigirUsuario());
  return (
    <section aria-labelledby="h-configuracoes" className="grid gap-5">
      <div className="grid gap-1">
        <h1 id="h-configuracoes" className="text-title-1-medium text-text-primary">
          Configurações
        </h1>
        <p className="text-body-regular text-text-secondary">Preferências da sua conta</p>
      </div>
      <ConfiguracoesDoCronometro metaPadrao={metaPadraoMinutos} />
    </section>
  );
}
