// Gere, liste ou revogue tokens de acesso ao MCP (/api/mcp) sem abrir o navegador.
// Uso: node scripts/mcp-token.mjs criar <email> [nome]
//      node scripts/mcp-token.mjs listar <email>
//      node scripts/mcp-token.mjs revogar <email> <id>
// Requer DATABASE_URL. O texto puro do token só é exibido na criação; o banco guarda apenas o hash SHA-256.
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { Pool } from "pg";

const PREFIXO = "el_mcp_";
const USO = "Uso: node scripts/mcp-token.mjs criar <email> [nome] | listar <email> | revogar <email> <id>";
const [comando, email, ...resto] = process.argv.slice(2);

if (!comando || !email || !["criar", "listar", "revogar"].includes(comando)) {
  console.error(USO);
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL não definida.");
  process.exit(1);
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const hashDoToken = (token) => createHash("sha256").update(token, "utf8").digest("hex");
const dataHora = (data) => (data ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(data) : "—");

try {
  const {
    rows: [usuario],
  } = await pool.query('select id, email from "user" where lower(email) = lower($1)', [email.trim()]);
  if (!usuario) {
    console.error(`Usuário não encontrado: ${email.trim()}`);
    process.exitCode = 1;
  } else if (comando === "criar") {
    const nome = resto.join(" ").trim() || "CLI";
    if ([...nome].length > 60) {
      console.error("O nome do token pode ter no máximo 60 caracteres.");
      process.exitCode = 1;
    } else {
      const token = `${PREFIXO}${randomBytes(32).toString("base64url")}`;
      const prefixo = token.slice(0, PREFIXO.length + 5);
      const id = randomUUID();
      await pool.query("insert into token_mcp (id, usuario_id, nome, prefixo, hash) values ($1, $2, $3, $4, $5)", [
        id,
        usuario.id,
        nome,
        prefixo,
        hashDoToken(token),
      ]);
      console.log(`Token criado para ${usuario.email} (${nome}).`);
      console.log(`id: ${id}`);
      console.log(`token: ${token}`);
      console.log("Copie agora: o texto puro não é guardado e não será exibido de novo.");
    }
  } else if (comando === "listar") {
    const { rows } = await pool.query(
      "select id, nome, prefixo, criado_em, ultimo_uso_em, revogado_em from token_mcp where usuario_id = $1 order by criado_em desc, id desc",
      [usuario.id],
    );
    if (rows.length === 0) console.log("Nenhum token criado.");
    for (const t of rows) {
      console.log(
        `${t.revogado_em ? "revogado" : "ativo"}  ${t.id}  ${t.prefixo}…  ${t.nome}  criado ${dataHora(t.criado_em)}  último uso ${dataHora(t.ultimo_uso_em)}${t.revogado_em ? `  revogado ${dataHora(t.revogado_em)}` : ""}`,
      );
    }
  } else {
    const id = resto[0];
    if (!id) {
      console.error("Informe o id do token. Veja com: node scripts/mcp-token.mjs listar <email>");
      process.exitCode = 1;
    } else {
      const {
        rows: [revogado],
      } = await pool.query(
        "update token_mcp set revogado_em = now() where id = $1 and usuario_id = $2 and revogado_em is null returning id",
        [id, usuario.id],
      );
      if (revogado) {
        console.log(`Token ${id} revogado.`);
      } else {
        const {
          rows: [existe],
        } = await pool.query("select revogado_em from token_mcp where id = $1 and usuario_id = $2", [id, usuario.id]);
        if (existe) {
          console.log(`Token ${id} já estava revogado.`);
        } else {
          console.error("Token não encontrado para este Usuário.");
          process.exitCode = 1;
        }
      }
    }
  }
} catch (erro) {
  console.error("Falha ao acessar o banco:", erro.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
