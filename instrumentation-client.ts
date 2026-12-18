// Roda antes do app no navegador: avisa erros que nenhuma tela pegou (src/lib/reportError.ts).
import { flushErrors, rememberPage, reportError } from "@/lib/reportError";

rememberPage();
window.addEventListener("error", (e) => {
  // Imagem ou script que não carregou também cai aqui, sem erro dentro.
  if (e.error ?? e.message) reportError("janela", e.error ?? e.message);
});
window.addEventListener("unhandledrejection", (e) => reportError("promessa", e.reason));
window.addEventListener("online", () => void flushErrors());
void flushErrors();
