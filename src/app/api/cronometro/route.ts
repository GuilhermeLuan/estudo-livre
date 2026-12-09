import { obterAuth } from "@/auth";
import { obterDb } from "@/db";
import { responderCronometro } from "./responder";

export function GET(requisicao: Request) {
  return responderCronometro(obterDb(), obterAuth(), requisicao.headers);
}
