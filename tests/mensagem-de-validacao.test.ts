import { expect, test } from "vitest";
import { mensagemDeValidacao } from "@/components/base/input/hint-text";

const invalido = (motivo: Partial<ValidityState>) => ({ isInvalid: true, validationErrors: ["Please fill out this field."], validationDetails: motivo as ValidityState });

test("a validação do navegador vira mensagem em pt-BR", () => {
  expect(mensagemDeValidacao(invalido({ valueMissing: true }))).toBe("Preencha este campo.");
  expect(mensagemDeValidacao(invalido({ tooShort: true }), 8)).toBe("Use pelo menos 8 caracteres.");
  expect(mensagemDeValidacao(invalido({ customError: true }))).toBe("Please fill out this field.");
});
