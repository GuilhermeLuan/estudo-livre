"use client";

import { RiAddLine, RiFileCopyLine, RiKey2Line } from "@remixicon/react";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { Chip } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { AlertDialog } from "@/components/base/modal/modal";
import type { TokenMcpNaTela } from "@/mcp/tipos";
import { criarTokenMcpDaConta, revogarTokenMcpDaConta } from "./acoes-mcp";
import { Aviso } from "./aviso";

const dataHora = (iso: string) => new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

/** Seção "Acesso via MCP" das Configurações: criar (mostrando o token uma vez), listar e revogar tokens do Usuário. */
export function ConfiguracoesMcp({ tokens }: { tokens: TokenMcpNaTela[] }) {
  const [nome, setNome] = useState("");
  const [tokenNovo, setTokenNovo] = useState<string | null>(null);
  const textoDoToken = useRef<HTMLElement>(null);
  const [naoCopiou, setNaoCopiou] = useState(false);
  const [criando, iniciarCriacao] = useTransition();
  const [paraRevogar, setParaRevogar] = useState<TokenMcpNaTela | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  function criar(evento: FormEvent) {
    evento.preventDefault();
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) return setErro("Informe um nome para o token.");
    setErro(null);
    setAviso(null);
    const dados = new FormData();
    dados.set("nome", nomeLimpo);
    iniciarCriacao(async () => {
      const estado = await criarTokenMcpDaConta({}, dados);
      if (estado.erro) return setErro(estado.erro);
      setTokenNovo(estado.token ?? null);
      setNaoCopiou(false);
      setNome("");
      setAviso(`Token “${nomeLimpo}” criado. Copie agora: ele não será exibido de novo.`);
    });
  }

  async function copiar() {
    if (!tokenNovo) return;
    try {
      await navigator.clipboard.writeText(tokenNovo);
      setNaoCopiou(false);
      setAviso("Token copiado.");
    } catch {
      // Em HTTP fora de localhost o navegador não dá acesso à área de transferência: o token já fica selecionado.
      window.getSelection()?.selectAllChildren(textoDoToken.current!);
      setNaoCopiou(true);
    }
  }

  async function revogar() {
    const alvo = paraRevogar;
    if (!alvo) return;
    setErro(null);
    const { erro: falha } = await revogarTokenMcpDaConta(alvo.id);
    if (falha) {
      setErro(falha);
      throw new Error(falha);
    }
    setParaRevogar(null);
    if (tokenNovo?.startsWith(alvo.prefixo)) setTokenNovo(null);
    setAviso(`Token “${alvo.nome}” revogado.`);
  }

  return (
    <section aria-labelledby="h-mcp" className="grid max-w-[720px] gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-6">
      <div className="grid gap-1">
        <h2 id="h-mcp" className="flex items-center gap-2 text-title-3-medium text-text-primary">
          <RiKey2Line className="size-5 text-foreground-icon-secondary" aria-hidden />
          Acesso via MCP
        </h2>
        <p className="text-body-2-regular text-text-secondary">
          Conecte um cliente MCP (como um assistente de IA) ao Estudo Livre com um token só desta conta. O token permite ler e escrever os seus dados de estudo; guarde-o como uma senha e revogue-o se ele vazar.
        </p>
      </div>

      <form onSubmit={criar} className="grid gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 basis-64">
            <Input
              label="Nome do token"
              name="nome"
              placeholder="Ex.: Notebook, assistente de IA"
              value={nome}
              onChange={setNome}
              maxLength={60}
              isRequired
            />
          </div>
          <Button type="submit" leadingIcon={RiAddLine} disabled={criando}>
            {criando ? "Criando…" : "Criar token"}
          </Button>
        </div>
        <p className="text-caption-1-medium text-text-tertiary">O token aparece uma única vez, logo depois de criado. O servidor guarda só um hash, não o texto.</p>
      </form>

      {tokenNovo && (
        <div className="grid gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default p-4">
          <div className="grid gap-1">
            <h3 className="text-body-medium text-text-primary">Token novo</h3>
            <p className="text-body-2-regular text-text-secondary">Copie agora: ele não será exibido de novo. Use no cabeçalho Authorization: Bearer &lt;token&gt;.</p>
          </div>
          <code ref={textoDoToken} className="block select-all break-all rounded-xl border border-border-button-default bg-background-primary-default px-3 py-2.5 font-mono text-body-2-regular text-text-primary">
            {tokenNovo}
          </code>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="small" leadingIcon={RiFileCopyLine} onClick={copiar}>
              Copiar token
            </Button>
            <Button type="button" variant="ghost" size="small" onClick={() => setTokenNovo(null)}>
              Já salvei
            </Button>
          </div>
          {naoCopiou && (
            <p role="alert" className="text-caption-1-medium text-text-error-primary">
              Não foi possível copiar automaticamente. O token está selecionado: copie com Ctrl+C, ou Cmd+C no Mac.
            </p>
          )}
        </div>
      )}

      <div className="h-px bg-separator-border" />

      <div className="grid gap-3">
        <h3 className="text-body-medium text-text-primary">Tokens desta conta</h3>
        {tokens.length === 0 ? (
          <p className="text-body-2-regular text-text-secondary">Nenhum token criado ainda. Crie um acima para conectar um cliente MCP.</p>
        ) : (
          <ul className="grid gap-2">
            {tokens.map((token) => {
              const ativo = token.revogadoEm === null;
              return (
                <li key={token.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-border-button-default bg-background-secondary-default px-4 py-3">
                  <div className="grid min-w-0 flex-1 basis-64 gap-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="min-w-0 text-body-medium wrap-anywhere text-text-primary">{token.nome}</span>
                      <Chip variant="caption" color={ativo ? "lime" : "neutral"}>
                        {ativo ? "Ativo" : "Revogado"}
                      </Chip>
                    </div>
                    <span className="text-caption-1-regular text-text-secondary">
                      <code className="font-mono">{token.prefixo}…</code> · criado em {dataHora(token.criadoEm)}
                      {token.ultimoUsoEm ? ` · último uso em ${dataHora(token.ultimoUsoEm)}` : " · ainda não usado"}
                      {token.revogadoEm ? ` · revogado em ${dataHora(token.revogadoEm)}` : ""}
                    </span>
                  </div>
                  {ativo && (
                    <Button type="button" variant="secondary" size="small" onClick={() => setParaRevogar(token)}>
                      Revogar
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {erro && (
        <p role="alert" className="text-body-regular text-text-error-primary">
          {erro}
        </p>
      )}

      <AlertDialog
        isOpen={paraRevogar !== null}
        onOpenChange={(aberto) => {
          if (!aberto) setParaRevogar(null);
        }}
        title="Revogar token?"
        description={
          paraRevogar && (
            <span className="wrap-anywhere">O token “{paraRevogar.nome}” deixa de funcionar imediatamente em qualquer cliente conectado. Não pode ser desfeito.</span>
          )
        }
        confirmLabel="Revogar"
        cancelLabel="Cancelar"
        pendingLabel="Revogando…"
        onConfirm={revogar}
      />
      <Aviso texto={aviso} aoSumir={() => setAviso(null)} />
    </section>
  );
}
