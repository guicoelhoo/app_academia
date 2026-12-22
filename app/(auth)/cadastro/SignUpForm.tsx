"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/auth/AuthCard";
import { GoogleButton } from "@/components/auth/GoogleButton";
import { ResendConfirmation } from "@/components/auth/ResendConfirmation";
import { inviteCode, invitePath } from "@/lib/invite";
import { signUp } from "../actions";

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUp, undefined);
  const f = state?.fields;
  const convite = inviteCode(useSearchParams().get("convite"));
  const login = convite ? `/login?de=${encodeURIComponent(invitePath(convite))}` : "/login";

  if (state?.ok)
    return (
      <div className="grid gap-4">
        <FormMessage ok={state.ok} />
        <ResendConfirmation login={f?.email} justSent />
        <Link href={login} className="justify-self-center py-2 text-sm font-semibold text-acc-2">
          Voltar para entrar
        </Link>
      </div>
    );

  return (
    <form action={action} className="grid gap-4">
      <GoogleButton next={convite ? invitePath(convite) : "/"} />
      {convite ? (
        <>
          <input type="hidden" name="convite" value={convite} />
          <FormMessage ok="Ao confirmar o e-mail, você e quem te chamou já ficam amigos." />
        </>
      ) : null}
      <Field
        label="Nome"
        name="name"
        defaultValue={f?.name}
        autoComplete="name"
        maxLength={60}
        required
      />
      <Field
        label="Usuário"
        name="username"
        defaultValue={f?.username}
        autoComplete="username"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        pattern="@?[a-zA-Z0-9._]{3,30}"
        title="3 a 30 letras, números, ponto ou _"
        placeholder="ex.: joao.silva"
        required
      />
      <Field
        label="E-mail"
        name="email"
        type="email"
        defaultValue={f?.email}
        autoComplete="email"
        autoCapitalize="none"
        required
      />
      <Field
        label="Senha"
        name="password"
        type="password"
        autoComplete="new-password"
        minLength={8}
        placeholder="mínimo de 8 caracteres"
        required
      />
      <label className="flex items-start gap-3 text-sm text-ink-2">
        <input
          type="checkbox"
          name="terms"
          defaultChecked={!!f}
          className="mt-0.5 size-5 flex-none accent-[var(--acc)]"
          required
        />
        <span>
          Li e aceito os{" "}
          <Link href="/termos" target="_blank" className="font-semibold text-acc-2 underline">
            termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" target="_blank" className="font-semibold text-acc-2 underline">
            política de privacidade
          </Link>
          , inclusive o uso dos meus dados de saúde (peso e composição corporal) para mostrar meu
          progresso.
        </span>
      </label>
      <FormMessage error={state?.error} />
      <SubmitButton pending={pending}>Criar conta</SubmitButton>
      <p className="justify-self-center py-2 text-sm text-mute">
        Já tem conta?{" "}
        <Link href={login} className="font-semibold text-acc-2">
          Entrar
        </Link>
      </p>
    </form>
  );
}
