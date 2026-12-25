// Guarda o convite do navegador, que pode chegar antes de a página ficar pronta.
export const GUARDAR_CONVITE = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__convite=e;dispatchEvent(new Event("convite"))})`;
