import { obterDb } from "@/db";
import { responderMcp } from "./responder";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET e DELETE também passam pelo token; sem sessão de MCP, o handler responde 405 depois de autenticar. */
export function GET(requisicao: Request) {
  return responderMcp(obterDb(), requisicao);
}

export function POST(requisicao: Request) {
  return responderMcp(obterDb(), requisicao);
}

export function DELETE(requisicao: Request) {
  return responderMcp(obterDb(), requisicao);
}
