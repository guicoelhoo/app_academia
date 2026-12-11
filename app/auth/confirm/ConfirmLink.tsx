"use client";
// Destino dos links de e-mail (senha nova e confirmação do cadastro). O link só é gasto quando a
// pessoa toca em Continuar: abrir a página não basta, porque provedores de e-mail visitam os links
// antes dela. Funciona em qualquer navegador, não só no que fez o pedido.
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { confirmLink } from "../../(auth)/actions";
import { AuthCard, FormMessage, SubmitButton } from "@/components/auth/AuthCard";

const linkCls = "justify-self-center py-2 text-sm font-semibold text-acc-2";

export function ConfirmLink() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState(confirmLink, undefined);
  const token = params.get("token_hash");
  const recovery = params.get("type") === "recovery";
  const otherBrowser = params.get("erro") === "navegador";

  if (!token || state?.error)
    return (
      <AuthCard title="Este link não abriu">
        <div className="grid gap-4">
          <FormMessage
            error={
              otherBrowser
                ? "Este link só abre no navegador em que foi pedido. Peça outro e abra o e-mail neste mesmo navegador."
                : "O link expirou, já foi usado ou foi trocado por um mais novo. Vale só o do e-mail mais recente."
            }
          />
          {recovery ? null : (
            <p className="text-sm text-mute">
              Se você estava confirmando o cadastro, tente entrar: o e-mail já pode estar
              confirmado.
            </p>
          )}
          <Link
            href="/esqueci-senha"
            className="press grid h-14 place-items-center rounded-2xl bg-acc text-[17px] font-bold text-white"
          >
            Pedir link de senha nova
          </Link>
          <Link href="/login" className={linkCls}>
            Entrar
          </Link>
        </div>
      </AuthCard>
    );

  return (
    <AuthCard
      title={recovery ? "Criar senha nova" : "Confirmar e-mail"}
      lead={
        recovery
          ? "Toque em Continuar para escolher a senha nova."
          : "Toque em Continuar para confirmar seu e-mail e entrar."
      }
    >
      <form action={action} className="grid gap-4">
        <input type="hidden" name="token_hash" value={token} />
        <input type="hidden" name="type" value={params.get("type") ?? ""} />
        <SubmitButton pending={pending}>Continuar</SubmitButton>
      </form>
    </AuthCard>
  );
}
