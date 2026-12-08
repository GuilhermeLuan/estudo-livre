"use client";

import { RiInformationFill, RiTimerLine } from "@remixicon/react";
import { useEffect, useState, useTransition } from "react";
import { Chip, type ChipColor } from "@/components/base/badges/chip";
import { Button } from "@/components/base/buttons/button";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { DESCANSOS, METAS_DO_POMODORO } from "@/dominio";
import { salvarDescansoPadraoDaConta, salvarModoPadrao } from "./acoes-configuracao";
import { Aviso } from "./aviso";
import { nomeDoModo } from "./cronometro";

type Permissao = NotificationPermission | "indisponivel";

const SITUACAO: Record<Permissao, { texto: string; cor: ChipColor }> = {
  granted: { texto: "Permitidas", cor: "lime" },
  default: { texto: "Não permitidas", cor: "yellow" },
  denied: { texto: "Bloqueadas", cor: "rose" },
  indisponivel: { texto: "Indisponíveis", cor: "neutral" },
};

const lerPermissao = (): Permissao => ("Notification" in window ? Notification.permission : "indisponivel");

/** A seção Cronômetro das Configurações: o modo do botão Iniciar e a permissão de notificações. */
export function ConfiguracoesDoCronometro({ metaPadrao, descansoPadrao }: { metaPadrao: number | null; descansoPadrao: number }) {
  const [modo, setModo] = useState(metaPadrao === null ? "livre" : String(metaPadrao));
  const [descanso, setDescanso] = useState(String(descansoPadrao));
  const [permissao, setPermissao] = useState<Permissao>("default");
  const [aviso, setAviso] = useState<string | null>(null);
  const [, executar] = useTransition();
  useEffect(() => setPermissao(lerPermissao()), []);

  function escolher(chave: string) {
    const anterior = modo;
    setModo(chave);
    const meta = chave === "livre" ? null : Number(chave);
    executar(async () => {
      const { erro } = await salvarModoPadrao(meta);
      if (erro) setModo(anterior);
      setAviso(erro ?? `Padrão salvo: ${nomeDoModo(meta)}.`);
    });
  }

  function escolherDescanso(chave: string) {
    const anterior = descanso;
    setDescanso(chave);
    executar(async () => {
      const { erro } = await salvarDescansoPadraoDaConta(Number(chave));
      if (erro) setDescanso(anterior);
      setAviso(erro ?? `Descanso padrão salvo: ${chave} min.`);
    });
  }

  async function permitir() {
    await Notification.requestPermission();
    setPermissao(lerPermissao());
  }

  const situacao = SITUACAO[permissao];
  return (
    <section aria-labelledby="h-cronometro" className="grid max-w-[720px] gap-5 rounded-3xl border border-border-button-default bg-background-primary-default p-6">
      <h2 id="h-cronometro" className="flex items-center gap-2 text-title-3-medium text-text-primary">
        <RiTimerLine className="size-5 text-foreground-icon-secondary" aria-hidden />
        Cronômetro
      </h2>

      <div className="grid gap-2">
        <div className="grid gap-1">
          <h3 className="text-body-medium text-text-primary">Modo ao apertar Iniciar</h3>
          <p className="text-body-2-regular text-text-secondary">
            O que o botão Iniciar usa na Hoje, na Próxima etapa e nas Revisões. A seta ao lado do botão troca o modo só daquela vez.
          </p>
        </div>
        <SegmentedControl aria-label="Modo ao apertar Iniciar" className="justify-self-start" selectedKeys={[modo]} onSelectionChange={(chaves) => escolher(String([...chaves][0]))}>
          <SegmentedControlItem id="livre">Livre</SegmentedControlItem>
          {METAS_DO_POMODORO.map((meta) => (
            <SegmentedControlItem key={meta} id={String(meta)}>
              {nomeDoModo(meta)}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <p className="text-caption-1-medium text-text-tertiary">Pomodoro: o relógio conta para trás até a meta, toca um som e segue contando até você parar.</p>
      </div>

      <div className="h-px bg-separator-border" />

      <div className="grid gap-2">
        <div className="grid gap-1">
          <h3 className="text-body-medium text-text-primary">Descanso</h3>
          <p className="text-body-2-regular text-text-secondary">
            Quanto dura o descanso ao apertar Descansar no fim do pomodoro. A seta ao lado do botão troca a duração só daquela vez. Um som avisa quando o descanso acaba.
          </p>
        </div>
        <SegmentedControl aria-label="Duração do descanso" className="justify-self-start" selectedKeys={[descanso]} onSelectionChange={(chaves) => escolherDescanso(String([...chaves][0]))}>
          {DESCANSOS.map((minutos) => (
            <SegmentedControlItem key={minutos} id={String(minutos)}>
              {`${minutos} min`}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>

      <div className="h-px bg-separator-border" />

      <div className="flex flex-wrap items-center gap-4">
        <div className="grid min-w-0 flex-1 basis-80 gap-1">
          <div className="flex items-center gap-2">
            <h3 className="text-body-medium text-text-primary">Notificações</h3>
            <Chip variant="caption" color={situacao.cor}>
              {situacao.texto}
            </Chip>
          </div>
          <p className="text-body-2-regular text-text-secondary">
            {permissao === "denied"
              ? "O navegador bloqueou as notificações deste site. Para receber o aviso, libere-as nas configurações do navegador."
              : permissao === "indisponivel"
                ? "O navegador só permite notificações em endereços com HTTPS. Acesse o Estudo Livre por HTTPS para recebê-las."
                : "Avisam o fim do pomodoro enquanto o Estudo Livre estiver aberto em alguma aba, mesmo em segundo plano."}
          </p>
        </div>
        {permissao === "default" && (
          <Button variant="secondary" size="small" onClick={permitir}>
            Permitir notificações
          </Button>
        )}
      </div>

      <p className="flex items-start gap-2 rounded-xl bg-status-blue-background px-3 py-2.5 text-body-regular text-status-blue-text">
        <RiInformationFill className="mt-0.5 size-4 shrink-0" aria-hidden />
        Sem notificações, o fim do pomodoro aparece só dentro do app. No celular com a tela bloqueada, o aviso chega quando você volta ao app.
      </p>
      <Aviso texto={aviso} aoSumir={() => setAviso(null)} />
    </section>
  );
}
