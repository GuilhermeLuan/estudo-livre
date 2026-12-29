// Cada worker do Vitest usa o próprio banco (criado em global-setup.ts): os testes truncam as tabelas e não podem dividir um.
export function urlDoWorker(url: string, worker: number | string): string {
  const doWorker = new URL(url);
  doWorker.pathname = `/estudo_livre_teste_${worker}`;
  return doWorker.href;
}
