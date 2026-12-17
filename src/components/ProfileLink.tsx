"use client";
// Atalho fixo para Perfil e Configurações, no canto de cima das cinco abas.
import Link from "next/link";
import { useReadyAccount } from "@/lib/session/AccountContext";
import { Face } from "./Face";
import { Icon } from "./ui/Icon";

export function ProfileLink() {
  const account = useReadyAccount();
  if (!account) return null;
  return (
    <Link
      href="/perfil"
      aria-label="Perfil e configurações"
      className="press flex h-11 flex-none items-center gap-2 rounded-full bg-card-2 pr-1.5 pl-3"
    >
      <Icon name="gear" size={20} className="text-ink-2" />
      <Face
        name={account.profile.name}
        path={account.profile.avatar_path}
        className="size-8 text-xs"
      />
    </Link>
  );
}
