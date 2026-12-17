"use client";
// Exclusão definitiva da conta (LGPD): apaga tudo no servidor e neste aparelho. Usado no Perfil e
// na tela de quem ainda não tem programa.
import { useActionState } from "react";
import { deleteAccount, type FormState } from "../../app/(auth)/actions";
import { clearDevice } from "@/offline/device";
import { resetLogs } from "@/store/logs";
import { Button } from "./ui/primitives";

const inputCls =
  "h-[52px] w-full rounded-xl border border-transparent bg-card-2 px-4 text-base text-ink outline-none focus:border-acc";

export function DeleteAccount({ onCancel }: { onCancel: () => void }) {
  const [state, action, pending] = useActionState(async (prev: FormState, fd: FormData) => {
    if (
      String(fd.get("confirm") ?? "")
        .trim()
        .toUpperCase() === "EXCLUIR"
    ) {
      // A conta vai sumir: nada do que está no aparelho precisa subir.
      resetLogs();
      await clearDevice();
    }
    return deleteAccount(prev, fd);
  }, undefined);
  return (
    <form action={action} className="grid gap-3.5">
      <p className="text-mute">
        Apaga a conta e tudo o que é dela: treinos, cargas, peso, bioimpedância, refeições, fotos,
        recordes e check-ins. É imediato e não dá para desfazer.
      </p>
      <label className="grid gap-1.5 text-sm font-semibold text-ink-2">
        Para confirmar, digite EXCLUIR
        <input
          name="confirm"
          autoCapitalize="characters"
          autoComplete="off"
          className={inputCls}
          required
        />
      </label>
      {state?.error ? <p className="text-sm text-warn">{state.error}</p> : null}
      <div className="grid grid-cols-2 gap-2.5">
        <Button onClick={onCancel} disabled={pending}>
          Cancelar
        </Button>
        <Button type="submit" variant="danger" disabled={pending}>
          {pending ? "Excluindo…" : "Excluir"}
        </Button>
      </div>
    </form>
  );
}
