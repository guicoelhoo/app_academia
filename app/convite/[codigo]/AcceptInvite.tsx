"use client";
import Link from "next/link";
import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/auth/AuthCard";
import { acceptInvite } from "../actions";

export function AcceptInvite({ code, name }: { code: string; name: string }) {
  const [state, action, pending] = useActionState(acceptInvite, null);
  const r = state?.result;
  if (r === "accepted" || r === "already")
    return (
      <>
        <FormMessage ok={`Você e ${name} agora são amigos.`} />
        <Link
          href="/amigos"
          className="press grid h-14 place-items-center rounded-xl bg-acc text-lg font-bold text-on-acc"
        >
          Abrir o Brasa
        </Link>
      </>
    );
  return (
    <form action={action} className="grid gap-4">
      <input type="hidden" name="codigo" value={code} />
      <FormMessage
        error={
          r === "invalid"
            ? "Este convite não vale mais. Peça um link novo."
            : r
              ? "Não deu para aceitar agora. Tente de novo em instantes."
              : undefined
        }
      />
      <SubmitButton pending={pending}>Aceitar convite</SubmitButton>
    </form>
  );
}
