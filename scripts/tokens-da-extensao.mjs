// Gera extensao/tokens.css a partir do tema do app: a extensão não tem Tailwind nem build, então recebe as
// variáveis CSS como estão (paleta padrão do Tailwind, primitivas, semânticas claro suave e escuro, tipografia). Rode depois de mudar o tema:
//   node scripts/tokens-da-extensao.mjs
import { readFileSync, writeFileSync } from "node:fs";

/** O corpo do primeiro bloco que começa com `cabecalho {` numa linha própria; os blocos usados não têm chaves aninhadas. */
function bloco(css, cabecalho) {
  const inicio = css.search(new RegExp(`^${cabecalho.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{`, "m"));
  if (inicio < 0) throw new Error(`Bloco "${cabecalho}" não encontrado`);
  const abre = css.indexOf("{", inicio);
  const fecha = css.indexOf("}", abre);
  const corpo = css.slice(abre + 1, fecha);
  if (corpo.includes("{")) throw new Error(`Bloco "${cabecalho}" tem chaves aninhadas`);
  return corpo.trimEnd();
}

/** As cores da paleta padrão do Tailwind, que o tema do app referencia (neutral-500, lime-200...). */
const paletaDoTailwind = (css) => css.split("\n").filter((l) => /^\s*--color-[a-z]+(-\d+)?:/.test(l)).join("\n");

export function gerarTokens(tema, tipografia, tailwind) {
  return [
    "/* Gerado por scripts/tokens-da-extensao.mjs a partir de src/styles/theme.css e typography.css. Não edite. */",
    `:root {\n${paletaDoTailwind(tailwind)}\n}`,
    `:root {${bloco(tema, "@theme")}\n${bloco(tipografia, "@theme")}\n}`,
    `:root {${bloco(tema, ":root")}\n}`,
    `@media (prefers-color-scheme: dark) {\n:root {${bloco(tema, ".dark")}\n}\n}`,
    "",
  ].join("\n\n");
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const css = gerarTokens(readFileSync("src/styles/theme.css", "utf8"), readFileSync("src/styles/typography.css", "utf8"), readFileSync("node_modules/tailwindcss/theme.css", "utf8"));
  writeFileSync("extensao/tokens.css", css);
}
