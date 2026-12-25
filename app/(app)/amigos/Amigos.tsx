"use client";
// Amigos em três abas: publicações (Feed.tsx), ranking de dias treinados e a lista de amigos, com
// pedidos pelo @usuário. Precisa de internet: os dados dos amigos não ficam no aparelho.
// Tudo passa pelas funções do banco (friend_ranking, my_friends, send_friend_request…), que só
// mostram a contagem de dias de amigos aceitos que também participam. A meta do mês e a semana de
// cada um (MonthGoal.tsx) têm um aceite à parte do ranking.
import { useCallback, useEffect, useState } from "react";
import { toast } from "@/components/Toast";
import { Face } from "@/components/Face";
import { Icon } from "@/components/ui/Icon";
import { Button, Card, SectionTitle, Tabs, cx } from "@/components/ui/primitives";
import { addDays, programDow } from "@/domain/dates";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Training } from "@/store/useTraining";
import { Feed, type Avatars } from "./Feed";
import { InviteSheet } from "./InviteSheet";
import { MonthGoal } from "./MonthGoal";

/** name vem vazio em pedido enviado e ainda não aceito (o banco não revela o nome antes). */
type Friend = { user_id: string; name: string | null; username: string; kind: string };
type Row = { user_id: string; name: string; username: string; days: number; is_me: boolean };
type Scope = "semana" | "mes" | "geral";

const SCOPES = [
  ["semana", "Semana"],
  ["mes", "Mês"],
  ["geral", "Geral"],
] as const satisfies readonly (readonly [Scope, string])[];

const SENT: Record<string, (u: string) => string> = {
  sent: (u) => `Pedido enviado para @${u}`,
  accepted: () => "Vocês agora são amigos",
  pending: (u) => `O pedido para @${u} já está esperando resposta`,
  already: () => "Vocês já são amigos",
  self: () => "Esse é o seu @",
  not_found: (u) => `Ninguém com o @${u} no Brasa`,
  limit: () => "Muitos pedidos esperando resposta. Espere alguns serem aceitos",
};

function rangeOf(scope: Scope, today: string) {
  if (scope === "semana") return { p_from: addDays(today, -programDow(today)), p_to: today };
  if (scope === "mes") return { p_from: `${today.slice(0, 8)}01`, p_to: today };
  return { p_from: "2000-01-01", p_to: today };
}

type Tab = "feed" | "ranking" | "amigos";

export function Amigos({ t }: { t: Training }) {
  const db = supabaseBrowser();
  const me = t.profile.id;
  const [state, setState] = useState<"loading" | "offline" | "error" | "ready">("loading");
  const [share, setShare] = useState(false);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [avatars, setAvatars] = useState<Avatars>({});
  const [tab, setTab] = useState<Tab>("feed");
  const [scope, setScope] = useState<Scope>("semana");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [inviting, setInviting] = useState(false);

  // /amigos?aba=amigos vem dos primeiros passos e ?publicar=1, do resumo do treino (quem abre a
  // folha é o Feed). Num efeito, porque a aba pode já estar montada.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lê a URL ao voltar para a aba
    if (q.has("publicar")) setTab("feed");
    if (q.get("aba") !== "amigos") return;

    setTab("amigos");
    window.history.replaceState(null, "", "/amigos");
  }, []);

  const load = useCallback(async () => {
    try {
      const [p, f, a] = await Promise.all([
        db.from("profiles").select("share_ranking").eq("id", me).single(),
        db.rpc("my_friends"),
        db.rpc("friend_avatars"),
      ]);
      if (p.error || f.error) throw p.error ?? f.error;
      setShare(!!p.data.share_ranking);
      setFriends(f.data ?? []);
      // Sem as fotos a tela funciona igual, com as iniciais.
      setAvatars(
        Object.fromEntries(
          (a.data ?? []).map((x: { user_id: string; avatar_path: string }) => [
            x.user_id,
            x.avatar_path,
          ]),
        ),
      );
      setState("ready");
    } catch {
      setState(navigator.onLine ? "error" : "offline");
    }
  }, [db, me]);

  useEffect(() => {
    // Primeira carga ao abrir a aba (dados de fora do aparelho).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca assíncrona, não derivação
    void load();
  }, [load]);

  useEffect(() => {
    if (state !== "ready" || !share) return;
    let live = true;
    db.rpc("friend_ranking", rangeOf(scope, t.today)).then(
      ({ data, error }: { data: Row[] | null; error: unknown }) => {
        if (live) setRows(error ? [] : (data ?? []));
      },
    );
    return () => {
      live = false;
    };
  }, [db, state, share, scope, t.today, friends]);

  async function setSharing(on: boolean) {
    setBusy(true);
    const { error } = await db.from("profiles").update({ share_ranking: on }).eq("id", me);
    setBusy(false);
    if (error) return toast("Não deu para salvar agora. Tente de novo");
    setRows(null);
    setShare(on);
  }

  async function act(run: () => PromiseLike<{ error: unknown }>, ok?: string) {
    setBusy(true);
    const { error } = await run();
    setBusy(false);
    if (error) return toast("Não deu agora. Confira a internet e tente de novo");
    if (ok) toast(ok);
    await load();
  }

  if (state === "loading")
    return <div className="h-72 rounded-xl bg-card" aria-busy="true" aria-label="Carregando" />;
  if (state === "offline" || state === "error")
    return (
      <Card>
        <h3 className="text-lg">
          {state === "offline" ? "Sem conexão" : "Não deu para carregar agora"}
        </h3>
        <p className="text-mute">
          {state === "offline"
            ? "As publicações e o ranking precisam de internet. Seus treinos continuam salvos no aparelho."
            : "Tente de novo em instantes. Seus treinos continuam salvos no aparelho."}
        </p>
        <Button className="justify-self-start" onClick={() => void load()}>
          Tentar de novo
        </Button>
      </Card>
    );

  const incoming = friends.filter((f) => f.kind === "incoming");
  const outgoing = friends.filter((f) => f.kind === "outgoing");
  const accepted = friends.filter((f) => f.kind === "friend");

  return (
    <div className="grid gap-6">
      <Tabs
        label="Seção de Amigos"
        options={[
          ["feed", "Publicações"],
          ["ranking", "Ranking"],
          ["amigos", "Amigos"],
        ]}
        value={tab}
        onChange={setTab}
      />
      {incoming.length ? (
        <section className="grid gap-2">
          <SectionTitle title="Pedidos" aside={String(incoming.length)} />
          {incoming.map((f) => (
            <Person key={f.user_id} f={f} avatar={avatars[f.user_id]}>
              <Button
                size="sm"
                variant="primary"
                disabled={busy}
                onClick={() =>
                  act(
                    () => db.rpc("respond_friend_request", { p_from: f.user_id, p_accept: true }),
                    `Você e ${(f.name ?? f.username).split(" ")[0]} agora são amigos`,
                  )
                }
              >
                Aceitar
              </Button>
              <Button
                size="sm"
                variant="ghost"
                disabled={busy}
                onClick={() =>
                  act(() =>
                    db.rpc("respond_friend_request", { p_from: f.user_id, p_accept: false }),
                  )
                }
              >
                Recusar
              </Button>
            </Person>
          ))}
        </section>
      ) : null}

      {tab === "feed" ? (
        <Feed
          t={t}
          avatars={avatars}
          hasFriends={accepted.length > 0}
          onAddFriend={() => setTab("amigos")}
        />
      ) : null}

      {tab === "ranking" ? <MonthGoal t={t} avatars={avatars} /> : null}

      {tab !== "ranking" ? null : share ? (
        <Ranking
          avatars={avatars}
          rows={rows}
          scope={scope}
          setScope={(s) => {
            setRows(null);
            setScope(s);
          }}
          hasFriends={accepted.length > 0}
        />
      ) : (
        <Card>
          <h3 className="text-xl">Ranking entre amigos</h3>
          <p className="text-mute">
            Compare quantos dias cada um treinou na semana, no mês e no total. No ranking, seus
            amigos veem só essa contagem; treinos, cargas, peso e comida continuam só seus.
          </p>
          <Button
            variant="primary"
            className="justify-self-start"
            disabled={busy}
            onClick={() => setSharing(true)}
          >
            Participar do ranking
          </Button>
        </Card>
      )}

      {tab === "amigos" ? (
        <>
          <section className="grid gap-3">
            <SectionTitle title="Convidar" />
            <p className="text-mute">
              Mande um link. Quem aceitar já vira seu amigo, mesmo que ainda não tenha conta.
            </p>
            <Button className="justify-self-start" onClick={() => setInviting(true)}>
              <Icon name="share" size={18} />
              Convidar por link
            </Button>
            <InviteSheet open={inviting} onClose={() => setInviting(false)} />
          </section>
          <AddFriend
            busy={busy}
            onSend={async (raw) => {
              const u = raw.trim().replace(/^@/, "").toLowerCase();
              if (!u) return false;
              setBusy(true);
              const { data, error } = await db.rpc("send_friend_request", { p_username: u });
              setBusy(false);
              if (error) {
                toast("Não deu agora. Confira a internet e tente de novo");
                return false;
              }
              toast((SENT[data as string] ?? SENT.sent)(u));
              await load();
              return data === "sent" || data === "accepted";
            }}
          />

          {accepted.length ? (
            <section className="grid gap-2">
              <SectionTitle title="Amigos" aside={String(accepted.length)} />
              {accepted.map((f) => (
                <Person key={f.user_id} f={f} avatar={avatars[f.user_id]}>
                  <RemoveButton
                    label={`Desfazer amizade com ${f.name ?? "@" + f.username}`}
                    disabled={busy}
                    onConfirm={() => act(() => db.rpc("remove_friend", { p_other: f.user_id }))}
                  />
                </Person>
              ))}
            </section>
          ) : null}

          {outgoing.length ? (
            <section className="grid gap-2">
              <SectionTitle title="Esperando resposta" />
              {outgoing.map((f) => (
                <Person key={f.user_id} f={f} avatar={avatars[f.user_id]}>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => act(() => db.rpc("remove_friend", { p_other: f.user_id }))}
                  >
                    Cancelar
                  </Button>
                </Person>
              ))}
            </section>
          ) : null}
        </>
      ) : null}

      {share && tab === "ranking" ? (
        <button
          onClick={() => setSharing(false)}
          disabled={busy}
          className="press justify-self-start py-2 text-sm font-semibold text-mute"
        >
          Sair do ranking
        </button>
      ) : null}
    </div>
  );
}

function Ranking({
  avatars,
  rows,
  scope,
  setScope,
  hasFriends,
}: {
  avatars: Avatars;
  rows: Row[] | null;
  scope: Scope;
  setScope: (s: Scope) => void;
  hasFriends: boolean;
}) {
  const max = Math.max(1, ...(rows ?? []).map((r) => r.days));
  // Empate divide a posição (duas pessoas com 4 dias ficam ambas em 1º). A lista vem ordenada.
  const ranked = (rows ?? []).map((r, _, all) => ({
    ...r,
    pos: all.findIndex((x) => x.days === r.days) + 1,
  }));
  return (
    <section className="grid gap-3">
      <SectionTitle title="Dias treinados" />
      <Tabs label="Período do ranking" options={SCOPES} value={scope} onChange={setScope} />
      {rows == null ? (
        <div className="h-40 rounded-xl bg-card" aria-busy="true" aria-label="Carregando" />
      ) : (
        <ol className="grid">
          {ranked.map(({ pos, ...r }) => {
            return (
              <li
                key={r.user_id}
                className={cx(
                  "grid grid-cols-[28px_40px_1fr] items-center gap-3 border-b border-line py-3",
                )}
                aria-label={`${pos}º, ${r.is_me ? "você" : r.name}: ${r.days} ${r.days === 1 ? "dia" : "dias"}`}
              >
                <span
                  className={cx(
                    "display text-[26px]",
                    pos === 1 && r.days ? "text-ink" : "text-mute",
                  )}
                >
                  {pos}
                </span>
                <Face name={r.name} path={avatars[r.user_id]} />
                <span className="grid gap-1.5">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate">
                      <b className="font-semibold">{r.is_me ? "Você" : r.name.split(" ")[0]}</b>{" "}
                      <small className="text-xs text-mute">@{r.username}</small>
                    </span>
                    <span className="text-sm whitespace-nowrap tabular-nums">
                      <b className="font-semibold">{r.days}</b>{" "}
                      <span className="text-mute">{r.days === 1 ? "dia" : "dias"}</span>
                    </span>
                  </span>
                  <span className="h-1 overflow-hidden rounded-full bg-card-3">
                    <i
                      className={cx("block h-full rounded-full", r.is_me ? "bg-acc" : "bg-ink-2")}
                      style={{ width: `${(r.days / max) * 100}%` }}
                    />
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
      {rows && !hasFriends ? (
        <p className="text-sm text-mute">
          Convide amigos por link ou pelo @ para comparar. Só aparece quem também participa do
          ranking.
        </p>
      ) : null}
    </section>
  );
}

function AddFriend({ busy, onSend }: { busy: boolean; onSend: (u: string) => Promise<boolean> }) {
  const [u, setU] = useState("");
  return (
    <form
      className="grid gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        if (await onSend(u)) setU("");
      }}
    >
      <SectionTitle title="Adicionar pelo @" />
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <label className="flex h-12 items-center gap-1 rounded-xl border border-transparent bg-card-2 px-3.5 focus-within:border-acc">
          <span className="text-mute">@</span>
          <input
            value={u}
            onChange={(e) => setU(e.target.value.replace(/\s/g, "").slice(0, 31))}
            placeholder="usuario"
            aria-label="@usuário do amigo"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            className="w-full bg-transparent text-base outline-none placeholder:text-dim focus-visible:outline-none"
          />
        </label>
        <Button type="submit" disabled={busy || !u.trim()}>
          Enviar pedido
        </Button>
      </div>
    </form>
  );
}

function Person({
  f,
  avatar,
  children,
}: {
  f: Friend;
  avatar?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[40px_1fr_auto] items-center gap-3 border-t border-line py-2.5">
      <Face name={f.name} path={avatar} />
      {f.name ? (
        <span className="grid min-w-0 leading-tight">
          <b className="truncate font-semibold">{f.name}</b>
          <small className="truncate text-xs text-mute">@{f.username}</small>
        </span>
      ) : (
        <b className="truncate font-semibold">@{f.username}</b>
      )}
      <span className="flex items-center gap-1">{children}</span>
    </div>
  );
}

/** Remover em dois toques: o primeiro pede confirmação. */
function RemoveButton({
  label,
  disabled,
  onConfirm,
}: {
  label: string;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const [armed, setArmed] = useState(false);
  return armed ? (
    <Button size="sm" variant="danger" disabled={disabled} onClick={onConfirm} aria-label={label}>
      Desfazer
    </Button>
  ) : (
    <button
      onClick={() => setArmed(true)}
      aria-label={`Opções de ${label.replace("Desfazer amizade com ", "")}`}
      className="press grid size-11 place-items-center rounded-full text-mute"
    >
      <Icon name="more" size={20} />
    </button>
  );
}
