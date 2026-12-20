import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { config, proxy } from "@/proxy";

/** O proxy só roda nos caminhos que o matcher aceita: a rota fora dele nunca é redirecionada. */
const passaPeloProxy = (caminho: string) => config.matcher.some((m) => new RegExp(`^${m}$`).test(caminho));

describe("proxy", () => {
  it("deixa /api/cronometro e /api/mcp passarem sem cookie e segue levando /registros ao login", () => {
    expect(passaPeloProxy("/api/cronometro")).toBe(false);
    expect(passaPeloProxy("/api/mcp")).toBe(false);
    expect(passaPeloProxy("/api/mcp/")).toBe(false);
    expect(passaPeloProxy("/registros")).toBe(true);
    const resposta = proxy(new NextRequest("http://localhost:3000/registros"));
    expect(resposta.headers.get("location")).toBe("http://localhost:3000/entrar");
  });
});
