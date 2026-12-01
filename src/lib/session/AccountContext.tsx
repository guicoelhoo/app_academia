"use client";
import { createContext, use } from "react";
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
