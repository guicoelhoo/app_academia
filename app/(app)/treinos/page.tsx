import { EmptyState } from "@/components/EmptyState";

// Provisória: a tela de verdade chega ainda nesta fase.
export const metadata = { title: "Treinos" };

export default function Page() {
  return (
    <EmptyState
      title="Treinos chega em breve"
      body="Esta aba vai mostrar o calendário da semana, as fichas e o bloco de 4 semanas. Por enquanto, o treino de hoje fica no Início."
    />
  );
}
