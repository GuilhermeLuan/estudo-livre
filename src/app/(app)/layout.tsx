import { BarraDeAbas, CabecalhoMovel, FaixaMovelDoCronometro, Sidebar } from "@/app/navegacao";
import { ProvedorDoCronometro } from "@/app/cronometro";
import { contarRevisoesVencidas, obterConfiguracao, listarFaixasDosCiclos, listarTopicosDasMaterias, obterCronometro, obterHome } from "@/casos-de-uso";
import { obterDb } from "@/db";
import { cookies } from "next/headers";
import { exigirUsuario } from "@/sessao";

export default async function LayoutApp({ children }: { children: React.ReactNode }) {
  const usuarioLogado = await exigirUsuario();
  const [{ usuario, ciclos, arquivados }, ativo, topicos, faixasDosCiclos, revisoes, { metaPadraoMinutos, descansoPadraoMinutos }] = await Promise.all([
    obterHome(obterDb(), usuarioLogado),
    obterCronometro(obterDb(), usuarioLogado),
    listarTopicosDasMaterias(obterDb(), usuarioLogado),
    listarFaixasDosCiclos(obterDb(), usuarioLogado),
    contarRevisoesVencidas(obterDb(), usuarioLogado),
    obterConfiguracao(obterDb(), usuarioLogado),
  ]);
  const paraRegistro = (c: { id: string; nome: string; materias: { id: string; nome: string }[] }) => {
    const { minimo, ...faixas } = faixasDosCiclos.get(c.id)!;
    return c.materias.map((m) => ({ id: m.id, nome: m.nome, ciclo: c.nome, faixas, minimo, topicos: topicos.get(m.id) ?? [] }));
  };
  const materias = ciclos.flatMap(paraRegistro);
  const materiasArquivadas = arquivados.flatMap(paraRegistro);
  const sidebarRecolhida = (await cookies()).get("sidebar")?.value === "recolhida";
  const menu = { usuario, ciclos: ciclos.map((c) => ({ id: c.id, nome: c.nome })), arquivados: arquivados.length, revisoes };
  return (
    <ProvedorDoCronometro ativo={ativo} materias={materias} materiasArquivadas={materiasArquivadas} materiaPadrao={ciclos[0]?.proxima?.materiaId ?? materias[0]?.id ?? ""} metaPadrao={metaPadraoMinutos} descansoPadrao={descansoPadraoMinutos}>
      <Sidebar {...menu} recolhidaInicial={sidebarRecolhida} />
      <CabecalhoMovel {...menu} />
      <main className="px-4 pt-2 pb-40 lg:ps-[308px] lg:peer-data-recolhida:ps-[120px] motion-safe:lg:transition-[padding] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.77,0,0.175,1)] lg:pe-6 lg:pt-8 lg:pb-12">
        <div className="mx-auto max-w-[1160px] min-[1920px]:max-w-[1440px]">{children}</div>
      </main>
      <FaixaMovelDoCronometro />
      <BarraDeAbas />
    </ProvedorDoCronometro>
  );
}
