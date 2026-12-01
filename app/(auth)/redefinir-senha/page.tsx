"use client";
import { useActionState } from "react";
import { AuthCard, Field, FormMessage, SubmitButton } from "@/components/auth/AuthCard";
import { updatePassword } from "../actions";

export default function ResetPasswordPage() {
  const [state, action, pending] = useActionState(updatePassword, undefined);
  return (
    <AuthCard title="Senha nova" lead="Pelo menos 8 caracteres.">
      <form action={action} className="grid gap-4">
        <Field
          label="Senha nova"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
        <Field
          label="Repita a senha"
          name="confirm"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
        <FormMessage error={state?.error} />
        <SubmitButton pending={pending}>Salvar senha</SubmitButton>
      </form>
    </AuthCard>
  );
}
