import { EmptyState } from "@/components/EmptyState";

// Provisória: a tela de verdade chega ainda nesta fase.
export const metadata = { title: "Progresso" };

export default function Page() {
  return (
    <EmptyState
      title="Progresso chega em breve"
      body="Esta aba vai mostrar gráficos, recordes, peso e check-ins. Por enquanto, o treino de hoje fica no Início."
    />
  );
}
