import type { criarAuth } from "@/auth";
import { obterCronometro } from "@/casos-de-uso";
import type { Db } from "@/db";

const SEM_CACHE = { "Cache-Control": "no-store" };

/**
 * Diz à Extensão de bloqueio se o Cronômetro do Usuário da sessão está rodando.
 * Sem sessão responde 401: quem chama não é uma página, então nunca redireciona para /entrar (AD-025).
 */
export async function responderCronometro(db: Db, auth: ReturnType<typeof criarAuth>, headers: Headers, agora = new Date()): Promise<Response> {
  const sessao = await auth.api.getSession({ headers });
  if (!sessao) return Response.json({ erro: "Sem sessão" }, { status: 401, headers: SEM_CACHE });
  const cronometro = await obterCronometro(db, { id: sessao.user.id }, agora);
  return Response.json({ rodando: cronometro?.rodando ?? false }, { headers: SEM_CACHE });
}
