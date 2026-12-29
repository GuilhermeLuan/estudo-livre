import { execSync } from "node:child_process";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import type { TestProject } from "vitest/node";
import { criarDb } from "../src/db";
import { urlDoWorker } from "./banco-do-worker";

// Sobe um Postgres descartável via Docker, a menos que TEST_DATABASE_URL já aponte para um.
const CONTAINER = "estudo-livre-teste-pg";
const PORTA = 54329;

export default async function setup(projeto: TestProject) {
  let url = process.env.TEST_DATABASE_URL;
  let criouContainer = false;
  if (!url) {
    execSync(`docker rm -f ${CONTAINER}`, { stdio: "ignore" });
    // Sem fsync: o banco é descartável e cada DROP DATABASE sincronizaria milhares de arquivos dos TRUNCATE.
    execSync(
      `docker run -d --name ${CONTAINER} -e POSTGRES_PASSWORD=teste -e POSTGRES_DB=teste -p ${PORTA}:5432 postgres:17-alpine -c fsync=off`,
      { stdio: "ignore" },
    );
    criouContainer = true;
    url = `postgres://postgres:teste@localhost:${PORTA}/teste`;
    process.env.TEST_DATABASE_URL = url;
  }

  const db = criarDb(url);
  for (let tentativa = 0; ; tentativa++) {
    try {
      await db.execute("select 1");
      break;
    } catch (erro) {
      if (tentativa > 60) throw erro;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  for (let worker = 1; worker <= projeto.config.maxWorkers; worker++) {
    const urlDoBanco = urlDoWorker(url, worker);
    const banco = new URL(urlDoBanco).pathname.slice(1);
    await db.execute(`drop database if exists ${banco}`);
    await db.execute(`create database ${banco}`);
    const dbDoWorker = criarDb(urlDoBanco);
    await migrate(dbDoWorker, { migrationsFolder: "./drizzle" });
    await dbDoWorker.$client.end();
  }
  await db.$client.end();

  return () => {
    if (criouContainer) execSync(`docker rm -f ${CONTAINER}`, { stdio: "ignore" });
  };
}
