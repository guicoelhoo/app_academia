import { Suspense } from "react";
import { Execucao } from "./Execucao";

// Os 28 dias do bloco são conhecidos de antemão: as páginas ficam prontas no build
// (e, na fase de offline, em cache no aparelho).
export function generateStaticParams() {
  return Array.from({ length: 28 }, (_, i) => ({ dia: String(i) }));
}

export default function TreinoPage({ params }: PageProps<"/treino/[dia]">) {
  return (
    <Suspense fallback={<div className="fixed inset-0 z-40 bg-bg" aria-busy="true" />}>
      <Dia params={params} />
    </Suspense>
  );
}

async function Dia({ params }: { params: PageProps<"/treino/[dia]">["params"] }) {
  const { dia } = await params;
  return <Execucao dia={Number(dia)} />;
}
