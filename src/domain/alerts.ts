// Avisos do treino, em tom neutro e informativo (sem voz de técnico).
// Substituem os banners de Execucao e o coachLine do legado.
import { codeAt, exerciseIndex, weekOf } from "./program/calendar";
import type { Program } from "./program/schema";
import { fmt } from "./format";
import { progressOf, trend } from "./training";
import type { Sessions } from "./types";

export type Alert = { tone: "info" | "warn"; text: string };

/** Avisos no topo da execução de um treino editável (o de hoje ou o recuperado hoje). */
export function executionAlerts(opts: {
  program: Program;
  sessions: Sessions;
  i: number;
  sorenessToday?: number | null;
}): Alert[] {
  const { program, sessions, i, sorenessToday } = opts;
  const c = codeAt(program, i);
  if (!c) return [];
  const out: Alert[] = [];
  const t = trend(program, sessions, i);
  if (t === "down")
    out.push({
      tone: "warn",
      text: "Os 3 últimos treinos foram marcados como Brutal. A carga sugerida em cada série está 10% menor; o RPE pedido continua valendo.",
    });
  if (t === "up")
    out.push({
      tone: "info",
      text: "Os 3 últimos treinos foram marcados como Fácil. A carga sugerida em cada série está cerca de 5% maior, menos onde faltaram repetições da última vez; o RPE pedido continua valendo.",
    });
  if (sorenessToday != null && sorenessToday >= 8)
    out.push({
      tone: "warn",
      text: `Dor muscular ${sorenessToday}/10 hoje. Faça o aquecimento completo; se continuar travado, baixe 1 ponto de RPE e corte a última série de cada exercício. Dor articular ou pontada: pule o exercício.`,
    });
  const last = Object.entries(sessions)
    .map(([k, s]) => ({ x: Number(k), s }))
    .filter((v) => v.x !== i && codeAt(program, v.x) && v.s?.doneOn)
    .sort((a, b) => a.s!.doneOn!.localeCompare(b.s!.doneOn!) || a.x - b.x)
    .pop();
  if (last?.s?.pain) {
    const name = program.templates[codeAt(program, last.x)!].name;
    out.push({
      tone: "warn",
      text: `No ${name} de ${fmt(last.s.doneOn!)} você marcou dor. Se o mesmo movimento doer hoje, troque por uma variação sem dor. Se a dor passar de uma semana, procure um fisioterapeuta.`,
    });
  }
  if (weekOf(i) === 3)
    out.push({
      tone: "info",
      text: "Semana de deload: séries pela metade, RPE 5 a 6. Saia sentindo que daria para fazer mais.",
    });
  if (program.templates[c].bonus)
    out.push({
      tone: "info",
      text: "Treino extra é bônus: se a semana apertou, ele é o primeiro a sair e não conta como falta.",
    });
  return out;
}

/** Avisos na folha "Finalizar treino". */
export function finishAlerts(program: Program, sessions: Sessions, i: number): Alert[] {
  const s = sessions[i];
  const out: Alert[] = [];
  const { setsLeft: left, setsDone } = progressOf(program, sessions, i);
  if (left.length) {
    const ex = exerciseIndex(program);
    const names = [...new Set(left.map((k) => (ex[k.split("-")[0]]?.name ?? "").split(" (")[0]))];
    const list = names.slice(0, 3).join(", ") + (names.length > 3 ? "…" : "");
    out.push({
      tone: "warn",
      text: `${
        !setsDone
          ? "Você não marcou nenhuma série."
          : left.length === 1
            ? `Falta 1 série (${list}).`
            : `Faltam ${left.length} séries (${list}).`
      } O treino conta como feito mesmo assim. Se quiser, anote o motivo nas notas.`,
    });
  }
  if (s?.pain)
    out.push({
      tone: "warn",
      text: "Dor anotada. No próximo treino, troque o movimento que doeu por uma variação sem dor. Se passar de uma semana, procure um fisioterapeuta.",
    });
  if (s?.feel === "brutal")
    out.push({
      tone: "info",
      text: "Brutal anotado. Se os próximos dois também forem, a carga sugerida cai 10%.",
    });
  if (s?.feel === "easy" && !left.length)
    out.push({
      tone: "info",
      text: "Fácil anotado. Com mais dois seguidos, a carga sugerida sobe 5%.",
    });
  return out;
}
