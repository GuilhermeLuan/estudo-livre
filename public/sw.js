// Service worker mínimo: habilita a instalação do PWA. Não há modo offline,
// então não intercepta nem armazena nenhuma requisição.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});

// Clicar na notificação do fim do pomodoro volta para uma aba aberta do app, ou abre a Hoje.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((abas) => {
      const aba = abas[0];
      return aba ? aba.focus() : self.clients.openWindow("/");
    }),
  );
});
