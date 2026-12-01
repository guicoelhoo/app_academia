"use client";
import Link from "next/link";
import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton } from "@/components/auth/AuthCard";
import { requestPasswordReset } from "../actions";

export default function ForgotPasswordPage() {
  const [state, action, pending] = useActionState(requestPasswordReset, undefined);
  return (
    <AuthCard title="Esqueci minha senha" lead="Mandamos um link para criar uma senha nova.">
      <form action={action} className="grid gap-4">
        <Field
          label="E-mail ou usuário"
          name="login"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
        <FormMessage error={state?.error} ok={state?.ok} />
        <SubmitButton pending={pending}>Enviar link</SubmitButton>
        <Link href="/login" className="justify-self-center py-2 text-sm font-semibold text-acc-2">
          Voltar para entrar
        </Link>
      </form>
    </AuthCard>
  );
}
