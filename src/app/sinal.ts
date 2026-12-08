"use client";

// Um sinal sonoro gerado na hora pelo Web Audio, sem arquivo de áudio.
let contexto: AudioContext | null = null;

/**
 * Chame dentro de um clique: o navegador só deixa tocar som depois de um gesto do Usuário.
 * shortcut: aberto depois de recarregar a página, sem clique, o sinal pode não tocar; a notificação e o Aviso ainda avisam.
 */
export function liberarSom() {
  if (typeof AudioContext === "undefined") return;
  contexto ??= new AudioContext();
  void contexto.resume();
}

/** Três bipes curtos: `agudo` no fim do Pomodoro, grave no fim do Descanso. */
export function tocarSinal(agudo = true) {
  if (!contexto || contexto.state !== "running") return;
  const inicio = contexto.currentTime;
  for (let i = 0; i < 3; i++) {
    const t = inicio + i * 0.35;
    const osc = contexto.createOscillator();
    const volume = contexto.createGain();
    osc.type = "sine";
    osc.frequency.value = agudo ? 880 : 587;
    volume.gain.setValueAtTime(0.0001, t);
    volume.gain.exponentialRampToValueAtTime(0.3, t + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    osc.connect(volume).connect(contexto.destination);
    osc.start(t);
    osc.stop(t + 0.26);
  }
}
