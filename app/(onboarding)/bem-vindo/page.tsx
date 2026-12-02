import type { Metadata } from "next";
import { OnboardingFlow } from "./Onboarding";

export const metadata: Metadata = { title: "Bem-vindo" };
// A conta é lida no navegador; não há o que pré-montar no servidor.
export const instant = false;

export default function BemVindo() {
  return <OnboardingFlow />;
}
