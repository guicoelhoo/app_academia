"use client";
// Convidar por link: o link já chega pronto quando a folha abre, porque o iPhone só compartilha
// direto do toque (sem espera no meio).
import { useEffect, useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { toast } from "@/components/Toast";
import { Button } from "@/components/ui/primitives";
import { invitePath } from "@/lib/invite";
import { supabaseBrowser } from "@/lib/supabase/client";

type Invite = { code: string; expires_at: string };

const TEXT = "Vem treinar comigo no Brasa. Por este convite a gente já entra como amigos:";

export function InviteSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <BottomSheet open={open} onClose={onClose} title="Convidar por link">
      {open ? <InviteLink /> : null}
    </BottomSheet>
  );
}

function InviteLink() {
  const [invite, setInvite] = useState<Invite | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load(p_new: boolean) {
    setBusy(true);
    const { data, error } = await supabaseBrowser().rpc("my_invite", { p_new });
    setBusy(false);
    const row = (data as Invite[] | null)?.[0];
    if (error || !row) {
      if (p_new) toast("Não deu para trocar agora. Tente de novo");
      else setFailed(true);
      return;
    }
    setFailed(false);
    setInvite(row);
    if (p_new) toast("Link novo pronto. O antigo parou de valer");
  }
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca assíncrona ao abrir a folha
    void load(false);
  }, []);

  if (failed)
    return (
      <div className="grid gap-4">
        <p className="text-ink-2">Não deu para gerar o link. Confira a internet.</p>
        <Button disabled={busy} onClick={() => load(false)}>
          Tentar de novo
        </Button>
      </div>
    );

  const url = invite ? window.location.origin + invitePath(invite.code) : "";
  const canShare = typeof navigator.share === "function";

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      toast("Link copiado. É só colar na conversa");
    } catch {
      toast("Não deu para copiar. Segure o link para copiar");
    }
  }
  async function share() {
    try {
      await navigator.share({ text: TEXT, url });
    } catch (e) {
      // Fechar a folha do celular sem enviar não é erro.
      if (!(e instanceof DOMException && e.name === "AbortError")) await copy();
    }
  }

  return (
    <div className="grid gap-4">
      <p className="text-ink-2">
        Quem abrir e aceitar vira seu amigo na hora, sem pedido, e vê o que você publica. Mande só
        para quem você conhece.
      </p>
      <p
        className="min-h-12 rounded-xl bg-card-2 px-4 py-3 text-sm break-all text-ink-2 select-all"
        aria-busy={!invite}
      >
        {url || "Preparando o link…"}
      </p>
      <div className="grid gap-2">
        {canShare ? (
          <Button variant="primary" block disabled={!invite || busy} onClick={share}>
            Enviar convite
          </Button>
        ) : null}
        <Button
          variant={canShare ? "secondary" : "primary"}
          block
          disabled={!invite || busy}
          onClick={copy}
        >
          Copiar link
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm text-mute">
        <span>
          {invite
            ? `Vale até ${new Date(invite.expires_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}, para até 20 pessoas`
            : ""}
        </span>
        <Button
          size="sm"
          variant="ghost"
          className="-mx-3.5"
          disabled={!invite || busy}
          onClick={() => load(true)}
        >
          Trocar link
        </Button>
      </div>
    </div>
  );
}
