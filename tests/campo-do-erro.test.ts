import { describe, expect, it } from "vitest";
import { campoDoErro } from "@/app/formulario-ciclo";
import { CARGA_INVALIDA } from "@/dominio";

describe("campo do erro do servidor em FormularioNome", () => {
  it("leva cada recusa ao campo dela", () => {
    expect(campoDoErro(CARGA_INVALIDA)).toBe("horas");
    for (const erro of ["Informe o nome da matéria.", "O nome do tópico precisa ter de 1 a 200 caracteres.", "Já existe um tópico com este nome nesta matéria.", "Este ciclo já tem a matéria “Português”."])
      expect(campoDoErro(erro), erro).toBe("nome");
  });

  it("deixa no formulário a recusa que não é de um campo", () => {
    expect(campoDoErro("Ciclo arquivado. Reative para alterar.")).toBeUndefined();
    expect(campoDoErro(undefined)).toBeUndefined();
  });
});
