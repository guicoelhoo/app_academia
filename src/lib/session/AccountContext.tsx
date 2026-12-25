"use client";
import { createContext, use } from "react";
import { type Body, bodyFor } from "@/domain/models3d";
import type { Program } from "@/domain/program/schema";
import type { Profile } from "./useAccount";

export type ReadyAccount = {
  profile: Profile;
  program: { id: string; data: Program };
  patchProfile: (patch: Partial<Profile>) => void;
};
export const AccountContext = createContext<ReadyAccount | null>(null);

/** Perfil e programa do usuário logado, ou null enquanto carrega. */
export function useReadyAccount(): ReadyAccount | null {
  return use(AccountContext);
}

/** Corpo dos modelos 3D onde a conta não está no contexto (o montador de treino). */
export const FigureContext = createContext<Body | null>(null);

/** Corpo masculino ou feminino: o escolhido nas Configurações ou o do sexo respondido. */
export function useFigure(): Body {
  const account = useReadyAccount();
  return use(FigureContext) ?? bodyFor(account?.profile.onboarding);
}
