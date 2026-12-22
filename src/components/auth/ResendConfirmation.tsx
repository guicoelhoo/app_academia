"use client";
// Reenviar o e-mail de confirmação do cadastro. O servidor responde sempre a mesma coisa: não dá
// para descobrir por aqui quem tem conta. O Supabase aceita um pedido por minuto por pessoa.
import { useActionState, useEffect, useState } from "react";
import { resendConfirmation } from "../../../app/(auth)/actions";
import { Field, FormMessage } from "./AuthCard";

const WAIT_MS = 60_000;

/** `login`: e-mail ou @ já conhecido; sem ele, pergunta. `justSent`: um e-mail acabou de sair. */
export function ResendConfirmation({ login, justSent }: { login?: string; justSent?: boolean }) {
  const [state, action, pending] = useActionState(resendConfirmation, undefined);
  // Hora marcada, e não contagem: a pessoa sai para ver o e-mail e o relógio da aba desacelera.
  const [until, setUntil] = useState(() => (justSent ? Date.now() + WAIT_MS : 0));
  const [left, setLeft] = useState(justSent ? WAIT_MS / 1000 : 0);
  useEffect(() => {
    if (!until) return;
    const id = setInterval(() => {
      const s = Math.max(0, Math.ceil((until - Date.now()) / 1000));
      setLeft(s);
      if (!s) setUntil(0);
    }, 500);
    return () => clearInterval(id);
  }, [until]);

  return (
    <form
      action={action}
      onSubmit={() => {
        setUntil(Date.now() + WAIT_MS);
        setLeft(WAIT_MS / 1000);
      }}
      className="grid gap-4"
    >
      {login ? (
        <input type="hidden" name="login" value={login} />
      ) : (
        <Field
          label="E-mail ou usuário do cadastro"
          name="login"
          defaultValue={state?.login}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
      )}
      <FormMessage ok={state?.ok} />
      <button
        type="submit"
        disabled={pending || left > 0}
        className="press h-14 rounded-xl bg-card-2 text-lg font-bold tabular-nums disabled:opacity-60"
      >
        {pending
          ? "Enviando…"
          : left > 0
            ? `Reenviar e-mail em ${left} s`
            : "Reenviar e-mail de confirmação"}
      </button>
    </form>
  );
}
