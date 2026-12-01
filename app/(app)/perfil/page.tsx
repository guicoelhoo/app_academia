import { EmptyState } from "@/components/EmptyState";

// Provisória: a tela de verdade chega ainda nesta fase.
export const metadata = { title: "Perfil" };

export default function Page() {
  return (
    <EmptyState
      title="Perfil chega em breve"
      body="Esta aba vai mostrar foto, calendário do mês e configurações. Por enquanto, o treino de hoje fica no Início."
    />
  );
}
