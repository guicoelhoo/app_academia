import type { Metadata } from "next";
import { Suspense } from "react";
import { BuilderPage } from "./Builder";

export const metadata: Metadata = { title: "Montar treino" };
// A conta é lida no navegador; não há o que pré-montar no servidor.
export const instant = false;

export default function Montar() {
  return (
    <Suspense>
      <BuilderPage />
    </Suspense>
  );
}
