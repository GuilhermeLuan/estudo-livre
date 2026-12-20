/** Token como a tela de Configurações recebe: datas já em ISO 8601 (texto), sem o texto puro. */
export type TokenMcpNaTela = {
  id: string;
  nome: string;
  prefixo: string;
  criadoEm: string;
  ultimoUsoEm: string | null;
  revogadoEm: string | null;
};
