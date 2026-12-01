// "Hoje" do app. Fora de produção dá para forçar a data com ?dia=AAAA-MM-DD (como no legado),
// para testar dias de treino, descanso, domingo de check-in e deload.
import { isoOf } from "@/domain/dates";

export function todayISO(): string {
  if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
    const forced = new URLSearchParams(window.location.search).get("dia");
    if (forced && /^\d{4}-\d{2}-\d{2}$/.test(forced)) return forced;
  }
  return isoOf(new Date());
}
