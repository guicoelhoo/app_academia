// Erros do servidor (páginas, ações e rotas): mesmo aviso dos erros do navegador.
import type { Instrumentation } from "next";
import { buildReport, sendReport } from "@/lib/errorReport";

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NODE_ENV !== "production") return;
  const agent = request.headers["user-agent"];
  const report = buildReport(`servidor ${context.routeType}`, error, {
    path: context.routePath || request.path,
    agent: Array.isArray(agent) ? agent[0] : agent,
  });
  if (report) await sendReport(report, AbortSignal.timeout(3000));
};
