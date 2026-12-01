// Aparência: escuro (padrão), claro ou automático (segue o sistema). A escolha fica no aparelho
// (localStorage) e é aplicada antes da primeira pintura por THEME_SCRIPT, no <head> do layout.
export type Theme = "dark" | "light" | "auto";
export const THEME_KEY = "brasa:theme";

/** Script inline: lê a escolha, aplica html[data-theme] e a cor da barra do sistema. */
export const THEME_SCRIPT = `(function(){try{var k="${THEME_KEY}",m=matchMedia("(prefers-color-scheme: light)");function a(){var v=localStorage.getItem(k)||"dark",l=v==="light"||(v==="auto"&&m.matches);document.documentElement.dataset.theme=l?"light":"dark";var c=document.querySelector('meta[name="theme-color"]');if(c)c.setAttribute("content",l?"#f4f4f5":"#0a0a0a")}a();m.addEventListener("change",a);window.__brasaTheme=a}catch(e){}})();`;

export function getTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "auto" ? v : "dark";
  } catch {
    return "dark";
  }
}

export function setTheme(t: Theme) {
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {}
  (window as unknown as { __brasaTheme?: () => void }).__brasaTheme?.();
}
