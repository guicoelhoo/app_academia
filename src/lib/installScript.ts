// Guarda a oferta de instalação do navegador para src/lib/install.ts. Vai no <head>, antes do React.
// O preventDefault tira a faixa do próprio navegador; o botão fica no Início e nas Configurações.
export const INSTALL_SCRIPT = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__brasaInstall=e;dispatchEvent(new Event("brasa:install"))})`;
