/**
 * Roda no <head>, antes da primeira pintura: aplica a classe `dark` conforme a chave `tema` do aparelho
 * ("claro" ou "escuro") ou, sem ela, o sistema; acompanha mudanças do sistema e ajusta o theme-color do PWA.
 * Fica fora de tema.tsx porque um módulo "use client" chega ao layout do servidor como referência, não como texto.
 */
export const SCRIPT_DO_TEMA = `(function(){var d=document.documentElement,q=matchMedia("(prefers-color-scheme: dark)");function a(){var t=null;try{t=localStorage.getItem("tema")}catch(e){}var e=t?t==="escuro":q.matches;d.classList.toggle("dark",e);var m=document.querySelector('meta[name="theme-color"]');if(!m){m=document.createElement("meta");m.name="theme-color";document.head.appendChild(m)}m.content=e?"#121212":"#ebebe8"}window.aplicarTema=a;q.addEventListener("change",a);a()})()`;
