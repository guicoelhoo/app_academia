import { EmptyState } from "@/components/EmptyState";

// Provisória: a tela de verdade chega ainda nesta fase.
export const metadata = { title: "Nutrição" };

export default function Page() {
  return (
    <EmptyState
      title="Nutrição chega em breve"
      body="Esta aba vai mostrar macros do dia, refeições planejadas e água. Por enquanto, o treino de hoje fica no Início."
    />
  );
}
