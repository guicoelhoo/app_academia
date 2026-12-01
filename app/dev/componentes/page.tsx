import { notFound } from "next/navigation";
import { Showcase } from "./Showcase";

// Vitrine dos componentes para desenvolvimento e screenshots. Não existe em produção.
export const metadata = { title: "Componentes", robots: { index: false } };

export default function ComponentsPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <Showcase />;
}
