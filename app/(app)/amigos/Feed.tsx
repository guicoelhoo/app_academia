"use client";
// Publicações dos amigos: foto, legenda, "Mandou bem" e comentários. Só aparece o que cada um
// escolheu publicar, e só para amigos aceitos (RLS em posts, post_likes e post_comments).
import { useCallback, useEffect, useRef, useState } from "react";
import { BottomSheet } from "@/components/BottomSheet";
import { readSeen, writeSeen } from "@/offline/device";
import { Face } from "@/components/Face";
import { toast } from "@/components/Toast";
import { Icon } from "@/components/ui/Icon";
import { Button, CheckRow, cx } from "@/components/ui/primitives";
import { ago } from "@/domain/format";
import { workoutRecap } from "@/domain/recap";
import { toPostJpeg } from "@/lib/postPhoto";
import { useSignedUrl } from "@/lib/session/avatar";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Training } from "@/store/useTraining";

type Post = {
  id: string;
  user_id: string;
  name: string;
  username: string;
  is_me: boolean;
  caption: string | null;
  workout: string | null;
  photo_path: string | null;
  photo_ratio: number | null;
  created_at: string;
  likes: number;
  liked: boolean;
  liked_by: string[];
  comments: number;
};
type Comment = {
  id: string;
  user_id: string;
  name: string;
  body: string;
  created_at: string;
  can_delete: boolean;
};
export type Avatars = Record<string, string>;

const PAGE = 10;
const RETRY = "Não deu agora. Confira a internet e tente de novo";
const first = (name: string) => name.split(" ")[0];

export function Feed({
  t,
  avatars,
  hasFriends,
  onAddFriend,
}: {
  t: Training;
  avatars: Avatars;
  hasFriends: boolean;
  onAddFriend: () => void;
}) {
  const db = supabaseBrowser();
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [more, setMore] = useState(false);
  const [busy, setBusy] = useState(false);
  // "há 2 h" é contado a partir da última busca, não do relógio a cada desenho.
  const [now, setNow] = useState(() => Date.now());
  const [thread, setThread] = useState<Post | null>(null);
  // /amigos?publicar=1 vem do resumo do treino.
  const [publishing, setPublishing] = useState(() =>
    new URLSearchParams(window.location.search).has("publicar"),
  );

  const load = useCallback(
    async (before?: string) => {
      const { data, error } = await db.rpc("friend_feed", {
        p_limit: PAGE,
        ...(before ? { p_before: before } : {}),
      });
      if (error) {
        if (before) toast(RETRY);
        else setFailed(true);
        return;
      }
      const rows = (data ?? []) as Post[];
      setFailed(false);
      setNow(Date.now());
      setMore(rows.length === PAGE);
      setPosts((old) => (before ? [...(old ?? []), ...rows] : rows));
    },
    [db],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca assíncrona, não derivação
    void load();
    // A aba pode já estar montada: o valor inicial de `publishing` não é lido de novo.
    if (new URLSearchParams(window.location.search).has("publicar")) {
      setPublishing(true);
      window.history.replaceState(null, "", "/amigos");
    }
    // Voltar ao app mostra o que chegou enquanto ele estava fechado.
    const back = () => {
      if (document.visibilityState === "visible") void load();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [load]);

  const patch = (id: string, change: (p: Post) => Post) =>
    setPosts((all) => all?.map((p) => (p.id === id ? change(p) : p)) ?? null);

  async function toggleLike(p: Post) {
    const flip = (x: Post): Post => ({
      ...x,
      liked: !x.liked,
      likes: x.likes + (x.liked ? -1 : 1),
    });
    patch(p.id, flip);
    const me = t.profile.id;
    const { error } = p.liked
      ? await db.from("post_likes").delete().eq("post_id", p.id).eq("user_id", me)
      : await db.from("post_likes").insert({ post_id: p.id, user_id: me });
    // 23505: já estava marcado (outro aparelho).
    if (error && error.code !== "23505") {
      patch(p.id, flip);
      toast(RETRY);
    }
  }

  async function remove(p: Post) {
    const { error } = await db.from("posts").delete().eq("id", p.id);
    if (error) return toast(RETRY);
    if (p.photo_path) await db.storage.from("posts").remove([p.photo_path]);
    setPosts((all) => all?.filter((x) => x.id !== p.id) ?? null);
    toast("Publicação apagada");
  }

  return (
    <div className="grid gap-6">
      <button
        onClick={() => setPublishing(true)}
        className="press flex min-h-14 items-center gap-3 rounded-xl bg-card-2 px-3 text-left"
      >
        <Face name={t.profile.name} path={t.profile.avatar_path} className="size-9 text-xs" />
        <span className="flex-1 text-ink-2">Publicar foto do treino</span>
        <Icon name="cam" size={22} />
      </button>

      {failed ? (
        <div className="grid justify-items-start gap-3">
          <p className="text-mute">Não deu para carregar as publicações agora.</p>
          <Button onClick={() => void load()}>Tentar de novo</Button>
        </div>
      ) : posts == null ? (
        <div className="h-96 rounded-xl bg-card" aria-busy="true" aria-label="Carregando" />
      ) : posts.length === 0 ? (
        <div className="grid justify-items-start gap-3">
          <h2 className="text-lg">Nada publicado ainda</h2>
          <p className="text-mute">
            {hasFriends
              ? "A primeira foto pode ser a sua. Seus amigos veem, reagem e comentam."
              : "Convide um amigo para ver as fotos dele e mostrar as suas."}
          </p>
          {hasFriends ? null : <Button onClick={onAddFriend}>Convidar amigo</Button>}
        </div>
      ) : (
        <div className="grid gap-8">
          {posts.map((p) => (
            <PostCard
              key={p.id}
              p={p}
              now={now}
              avatar={avatars[p.user_id]}
              onLike={() => void toggleLike(p)}
              onThread={() => setThread(p)}
              onRemove={() => void remove(p)}
            />
          ))}
          {more ? (
            <Button
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await load(posts[posts.length - 1].created_at);
                setBusy(false);
              }}
            >
              Ver mais
            </Button>
          ) : null}
        </div>
      )}

      <BottomSheet open={publishing} onClose={() => setPublishing(false)} title="Publicar">
        {publishing ? (
          <Publish
            t={t}
            onDone={() => {
              setPublishing(false);
              toast("Publicado para os seus amigos");
              void load();
            }}
          />
        ) : null}
      </BottomSheet>
      <BottomSheet open={thread != null} onClose={() => setThread(null)} title="Comentários">
        {thread ? (
          <Thread
            post={thread}
            me={t.profile.id}
            avatars={avatars}
            onCount={(n) => patch(thread.id, (x) => ({ ...x, comments: n }))}
          />
        ) : null}
      </BottomSheet>
    </div>
  );
}

/** "Você, Ana e mais 2 mandaram bem" do ponto de vista de quem reagiu. */
function likesText(p: Post) {
  const names = [...(p.liked ? ["Você"] : []), ...p.liked_by.map(first)].slice(0, 2);
  const rest = p.likes - names.length;
  if (!names.length) return null;
  const who = rest > 0 ? `${names.join(", ")} e mais ${rest}` : names.join(" e ");
  return `${who} ${p.likes === 1 ? "curtiu" : "curtiram"}`;
}

function PostCard({
  p,
  now,
  avatar,
  onLike,
  onThread,
  onRemove,
}: {
  p: Post;
  now: number;
  avatar?: string;
  onLike: () => void;
  onThread: () => void;
  onRemove: () => void;
}) {
  const url = useSignedUrl("posts", p.photo_path);
  const who = p.is_me ? "Você" : first(p.name);
  const likes = likesText(p);
  return (
    <article className="grid gap-3" aria-label={`Publicação de ${p.is_me ? "você" : p.name}`}>
      <header className="flex items-center gap-3">
        <Face name={p.name} path={avatar} />
        <span className="grid min-w-0 flex-1 leading-snug">
          <b className="truncate font-bold">{who}</b>
          <small className="truncate text-sm text-mute">
            {[p.workout, ago(p.created_at, now)].filter(Boolean).join(", ")}
          </small>
        </span>
        {p.is_me ? <TwoTap label="Apagar publicação" onConfirm={onRemove} /> : null}
      </header>
      {p.photo_path ? (
        // Fotos muito altas ou largas são cortadas na tela; o espaço já fica reservado.
        <div
          className="-mx-5 overflow-hidden bg-card"
          style={{ aspectRatio: Math.min(1.91, Math.max(0.8, p.photo_ratio ?? 1)) }}
        >
          {url ? (
            // eslint-disable-next-line @next/next/no-img-element -- link assinado e temporário
            <img
              src={url}
              alt={`Foto publicada por ${p.is_me ? "você" : p.name}`}
              loading="lazy"
              className="size-full object-cover"
            />
          ) : null}
        </div>
      ) : null}
      {p.caption ? <p className="break-words whitespace-pre-line">{p.caption}</p> : null}
      <div className="flex items-center gap-2">
        <button
          onClick={onLike}
          aria-pressed={p.liked}
          className={cx(
            "press inline-flex min-h-11 items-center gap-2 rounded-xl px-4 text-sm font-bold",
            p.liked ? "bg-acc text-on-acc" : "bg-card-2",
          )}
        >
          <Icon name="clap" size={20} /> Mandou bem
        </button>
        <button
          onClick={onThread}
          className="press inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-bold text-ink-2"
        >
          <Icon name="chat" size={20} />
          {p.comments
            ? `${p.comments} ${p.comments === 1 ? "comentário" : "comentários"}`
            : "Comentar"}
        </button>
      </div>
      {likes ? <p className="text-sm text-mute">{likes}</p> : null}
    </article>
  );
}

function Thread({
  post,
  me,
  avatars,
  onCount,
}: {
  post: Post;
  me: string;
  avatars: Avatars;
  onCount: (n: number) => void;
}) {
  const db = supabaseBrowser();
  const [rows, setRows] = useState<Comment[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    const { data, error } = await db.rpc("post_thread", { p_post: post.id });
    if (error) return setFailed(true);
    setFailed(false);
    setNow(Date.now());
    setRows(data ?? []);
    onCount((data ?? []).length);
  }
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- busca assíncrona, não derivação
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- só ao abrir a publicação
  }, [post.id]);

  return (
    <div className="grid gap-4">
      {failed ? (
        <Button onClick={() => void load()}>Tentar de novo</Button>
      ) : rows == null ? (
        <div className="h-20 rounded-xl bg-card-2" aria-busy="true" aria-label="Carregando" />
      ) : rows.length === 0 ? (
        <p className="text-mute">Nenhum comentário ainda.</p>
      ) : (
        <ul className="grid gap-4">
          {rows.map((c) => (
            <li key={c.id} className="flex items-start gap-3">
              <Face name={c.name} path={avatars[c.user_id]} className="size-9 text-xs" />
              <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="text-sm">
                  <b className="font-bold">{c.user_id === me ? "Você" : first(c.name)}</b>{" "}
                  <span className="text-mute">{ago(c.created_at, now)}</span>
                </span>
                <span className="break-words whitespace-pre-line">{c.body}</span>
              </span>
              {c.can_delete ? (
                <TwoTap
                  label={`Apagar comentário de ${c.user_id === me ? "você" : c.name}`}
                  onConfirm={async () => {
                    const { error } = await db.from("post_comments").delete().eq("id", c.id);
                    if (error) toast(RETRY);
                    else await load();
                  }}
                />
              ) : null}
            </li>
          ))}
        </ul>
      )}
      <form
        className="grid grid-cols-[1fr_auto] gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          const v = body.trim();
          if (!v || busy) return;
          setBusy(true);
          const { error } = await db
            .from("post_comments")
            .insert({ post_id: post.id, user_id: me, body: v });
          setBusy(false);
          if (error) return toast(RETRY);
          setBody("");
          await load();
        }}
      >
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={300}
          aria-label="Escrever comentário"
          placeholder="Escreva um comentário"
          className="h-12 min-w-0 rounded-xl border border-transparent bg-card-2 px-3.5 text-base outline-none placeholder:text-mute focus:border-acc"
        />
        <Button type="submit" variant="primary" disabled={busy || !body.trim()}>
          Enviar
        </Button>
      </form>
    </div>
  );
}

function Publish({ t, onDone }: { t: Training; onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<{ blob: Blob; ratio: number; url: string } | null>(null);
  const [caption, setCaption] = useState("");
  const [tag, setTag] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (photo) return () => URL.revokeObjectURL(photo.url);
  }, [photo]);

  // O treino feito hoje pode ir junto: só o nome e a duração.
  const { program, logs } = t;
  const today = logs.sessions[t.activeIdx];
  const recap =
    today?.doneOn === t.today ? workoutRecap(program, logs.sessions, logs.prs, t.activeIdx) : null;
  const workout = recap
    ? [recap.name.slice(0, 60), recap.minutes ? `${recap.minutes} min` : null]
        .filter(Boolean)
        .join(", ")
    : null;

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    try {
      const p = await toPostJpeg(file);
      setPhoto({ ...p, url: URL.createObjectURL(p.blob) });
    } catch {
      toast("Não consegui abrir essa imagem. Tente uma foto JPG ou PNG");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function publish() {
    const text = caption.trim();
    if (busy || (!photo && !text)) return;
    setBusy(true);
    const db = supabaseBrowser();
    const id = crypto.randomUUID();
    const path = photo ? `${t.profile.id}/${id}.jpg` : null;
    try {
      if (photo && path) {
        const up = await db.storage
          .from("posts")
          .upload(path, photo.blob, { contentType: "image/jpeg" });
        if (up.error) throw up.error;
      }
      const { error } = await db.from("posts").insert({
        id,
        user_id: t.profile.id,
        caption: text || null,
        workout: tag ? workout : null,
        photo_path: path,
        photo_ratio: photo?.ratio ?? null,
      });
      if (error) {
        if (path) await db.storage.from("posts").remove([path]);
        throw error;
      }
      writeSeen(t.profile.id, { ...readSeen(t.profile.id), posted: t.today });
      onDone();
    } catch (e) {
      const limit = String((e as { message?: string })?.message).includes("limite");
      toast(
        limit
          ? "Você chegou a 20 publicações hoje. Amanhã tem mais"
          : "Não deu para publicar. Confira a internet e tente de novo",
      );
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <button
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={photo ? "Trocar foto" : "Escolher foto"}
        className={cx(
          "press grid w-full place-items-center overflow-hidden rounded-xl bg-card-2",
          photo ? "max-h-[46dvh]" : "h-44",
        )}
      >
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element -- prévia local
          <img src={photo.url} alt="Prévia da foto" className="max-h-[46dvh] object-contain" />
        ) : (
          <span className="grid justify-items-center gap-2 font-bold">
            <Icon name="cam" size={28} />
            {busy ? "Abrindo a foto…" : "Tirar ou escolher foto"}
          </span>
        )}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      <textarea
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        maxLength={280}
        aria-label="Legenda"
        placeholder="Escreva uma legenda"
        className="min-h-[76px] w-full resize-none rounded-xl border border-transparent bg-card-2 px-3.5 py-3 text-base outline-none placeholder:text-mute focus:border-acc"
      />
      {workout ? (
        <CheckRow
          checked={tag}
          onToggle={() => setTag(!tag)}
          label="Mostrar o treino de hoje"
          sub={workout}
        />
      ) : null}
      <Button
        variant="primary"
        size="lg"
        block
        disabled={busy || (!photo && !caption.trim())}
        onClick={() => void publish()}
      >
        {busy && (photo || caption) ? "Publicando…" : "Publicar"}
      </Button>
      <p className="text-center text-sm text-mute">
        Só os amigos que você aceitou veem. Cargas e peso não vão junto.
      </p>
    </div>
  );
}

/** Apagar em dois toques: o primeiro pede confirmação. */
function TwoTap({ label, onConfirm }: { label: string; onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return armed ? (
    <Button size="sm" variant="danger" onClick={onConfirm} aria-label={label}>
      Apagar
    </Button>
  ) : (
    <button
      onClick={() => setArmed(true)}
      aria-label={`Opções: ${label.toLowerCase()}`}
      className="press -mr-2.5 grid size-11 flex-none place-items-center text-mute"
    >
      <Icon name="more" size={20} />
    </button>
  );
}
