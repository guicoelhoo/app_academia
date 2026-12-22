"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/auth/AuthCard";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { inviteFromPath, invitePath } from "@/lib/invite";
import { signIn } from "../actions";

export function LoginForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState(signIn, undefined);
  const linkError = params.get("erro") === "link";
  const convite = inviteFromPath(params.get("de"));
  const deleted = params.get("conta") === "excluida";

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
          state?.error ?? (linkError ? "O link expirou ou já foi usado. Peça outro." : undefined)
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
