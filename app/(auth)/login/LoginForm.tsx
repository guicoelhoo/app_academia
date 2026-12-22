"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/auth/AuthCard";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { ResendConfirmation } from "@/components/auth/ResendConfirmation";
import { inviteFromPath, invitePath } from "@/lib/invite";
import { signIn } from "../actions";

export function LoginForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState(signIn, undefined);
  const linkError = params.get("erro") === "link";
  const convite = inviteFromPath(params.get("de"));
  const deleted = params.get("conta") === "excluida";

  const googleError = params.get("erro") === "google";

  // Senha certa, falta o e-mail: dá para pedir outro sem digitar tudo de novo.
  if (state?.unconfirmed)
    return (
      <div className="grid gap-4">
        <p role="alert" className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          Falta confirmar seu e-mail. Abra o link que mandamos ou peça outro.
        </p>
        <ResendConfirmation login={state.login} />
        <a
          href={convite ? `/login?de=${encodeURIComponent(invitePath(convite))}` : "/login"}
          className="justify-self-center py-2 text-sm font-semibold text-acc-2"
        >
          Já confirmei, entrar
        </a>
      </div>
    );

  return (
    <form action={action} className="grid gap-4">
      <GoogleButton next={convite ? invitePath(convite) : "/"} />
      <input type="hidden" name="de" value={params.get("de") ?? "/"} />
      <Field
        label="E-mail ou usuário"
        name="login"
        defaultValue={state?.login}
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        required
      />
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete="current-password"
        required
      />
      {deleted ? <FormMessage ok="Sua conta e todos os seus dados foram excluídos." /> : null}
      <FormMessage
        error={
          state?.error ??
          (linkError
            ? "O link expirou ou já foi usado. Peça outro."
            : googleError
              ? "Não deu para entrar com o Google. Tente de novo ou use e-mail e senha."
              : undefined)
        }
      />
      <SubmitButton pending={pending}>Entrar</SubmitButton>
      <Link
        href="/esqueci-senha"
        className="justify-self-center py-2 text-sm font-semibold text-acc-2"
      >
        Esqueci minha senha
      </Link>
      <p className="justify-self-center text-sm text-mute">
        Não tem conta?{" "}
        <Link
          href={convite ? `/cadastro?convite=${convite}` : "/cadastro"}
          className="font-semibold text-acc-2"
        >
          Criar conta
        </Link>
      </p>
    </form>
  );
}
