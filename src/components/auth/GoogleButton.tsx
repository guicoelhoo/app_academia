"use client";
// "Continuar com Google". Só aparece com NEXT_PUBLIC_GOOGLE_LOGIN=1 (depois de configurar o
// provedor no Supabase: ver docs/OPERACAO.md). Quem entra pelo Google escolhe o @usuário e aceita
// os termos no primeiro acesso.
import { useEffect, useState } from "react";
import { FormMessage } from "./AuthCard";
import { supabaseBrowser } from "@/lib/supabase/client";

export const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_LOGIN === "1";

/** `next`: para onde ir depois de entrar (ex.: o convite que trouxe a pessoa). */
export function GoogleButton({ next = "/" }: { next?: string }) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  // Voltar da página do Google pode devolver esta tela congelada, com o botão ainda ocupado.
  useEffect(() => {
    const back = () => setBusy(false);
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, []);
  if (!googleEnabled) return null;
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setFailed(false);
          const { error } = await supabaseBrowser().auth.signInWithOAuth({
            provider: "google",
            options: {
              redirectTo: `${window.location.origin}/auth/callback?via=google&next=${encodeURIComponent(next)}`,
              // Quem tem mais de uma conta no aparelho escolhe com qual entrar.
              queryParams: { prompt: "select_account" },
            },
          });
          if (!error) return;
          setBusy(false);
          setFailed(true);
        }}
        className="press flex h-14 items-center justify-center gap-3 rounded-xl border border-transparent bg-card-2 text-lg font-bold disabled:opacity-60"
      >
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24z"
          />
          <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.3a12 12 0 0 0 0 10.8z" />
          <path
            fill="#EA4335"
            d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9z"
          />
        </svg>
        {busy ? "Abrindo o Google…" : "Continuar com Google"}
      </button>
      <FormMessage error={failed ? "Não deu para abrir o Google. Tente de novo." : undefined} />
      <div className="flex items-center gap-3 text-sm text-mute" aria-hidden="true">
        <span className="h-px flex-1 bg-line-2" />
        ou
        <span className="h-px flex-1 bg-line-2" />
      </div>
    </>
  );
}
