// "Hoje" do app. Fora de produção dá para forçar a data com ?dia=AAAA-MM-DD (como no legado),
// para testar dias de treino, descanso, domingo de check-in e deload. A data forçada fica
// guardada na aba (sessionStorage), então continua valendo ao navegar entre telas;
// ?dia=hoje volta ao dia real.
import { isoOf } from "@/domain/dates";

const KEY = "brasa:dia";

/** Hora atual, lida só no navegador, junto com o "hoje". */
export const nowMs = () => Date.now();

export function todayISO(): string {
  if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
    const q = new URLSearchParams(window.location.search).get("dia");
    if (q === "hoje") sessionStorage.removeItem(KEY);
    else if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) sessionStorage.setItem(KEY, q);
    const forced = sessionStorage.getItem(KEY);
    if (forced) return forced;
  }
  return isoOf(new Date());
}
