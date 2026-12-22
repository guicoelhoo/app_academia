// Página do convite por link. Pública: quem recebe pode ainda não ter conta. Abrir não aceita nada
// (os aplicativos de mensagem visitam o link para montar a prévia); a amizade nasce no toque em
// Aceitar ou ao criar a conta por aqui.
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { inviteCode, invitePath } from "@/lib/invite";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { AcceptInvite } from "./AcceptInvite";

// Sem o nome de quem convidou: a prévia aparece para qualquer um que receber a mensagem.
export const metadata: Metadata = {
  title: "Convite para treinar",
  description: "Aceite o convite e treine junto no Brasa.",
  robots: { index: false },
};

type Info = { name: string; username: string; state: "ok" | "self" | "friend" };

export default function InvitePage({ params }: PageProps<"/convite/[codigo]">) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-bg" aria-busy="true" />}>
      <Invite params={params} />
    </Suspense>
  );
}

async function Invite({ params }: { params: PageProps<"/convite/[codigo]">["params"] }) {
  const code = inviteCode((await params).codigo);
  const { data: auth } = await (await supabaseServer()).auth.getClaims();
  const viewer = auth?.claims?.sub ?? null;
  const { data, error } = code
    ? await supabaseAdmin().rpc("invite_info", { p_code: code, p_viewer: viewer })
    : { data: null, error: null };
  const info = (data as Info[] | null)?.[0];

  if (error)
    return (
      <AuthCard title="Não deu para abrir agora" lead="Tente de novo em instantes.">
        <Home loggedIn={!!viewer} />
      </AuthCard>
    );
  if (!code || !info)
    return (
      <AuthCard
        title="Este convite não vale mais"
        lead="Ele venceu ou foi trocado. Peça um link novo a quem convidou você."
      >
        <Home loggedIn={!!viewer} />
      </AuthCard>
    );
  if (info.state === "self")
    return (
      <AuthCard title="Este é o seu convite" lead="Mande o link para quem você quer chamar.">
        <Home loggedIn />
      </AuthCard>
    );
  if (info.state === "friend")
    return (
      <AuthCard title={`Você e ${info.name} já são amigos`}>
        <Home loggedIn />
      </AuthCard>
    );

  return (
    <AuthCard
      title={`${info.name} chamou você para treinar`}
      lead={
        viewer
          ? "Aceite para vocês virarem amigos no Brasa."
          : "O Brasa monta o treino, sugere as cargas e mostra a evolução. Criando a conta por aqui, vocês já entram como amigos."
      }
    >
      <div className="grid gap-4">
        {viewer ? (
          <AcceptInvite code={code} name={info.name} />
        ) : (
          <>
            <Link href={`/cadastro?convite=${code}`} className={primary}>
              Criar conta
            </Link>
            <Link
              href={`/login?de=${encodeURIComponent(invitePath(code))}`}
              className="press grid h-14 place-items-center rounded-xl bg-card-2 text-lg font-bold"
            >
              Já tenho conta
            </Link>
          </>
        )}
        <p className="text-sm text-mute">
          Amigos veem o nome, a foto de perfil e o que o outro publica. Cargas, peso e comida
          continuam só seus.
        </p>
        <p className="text-sm break-words text-mute">Convite de @{info.username}</p>
      </div>
    </AuthCard>
  );
}

const primary =
  "press grid h-14 place-items-center rounded-xl bg-acc text-lg font-bold text-on-acc";

function Home({ loggedIn }: { loggedIn: boolean }) {
  return (
    <Link href={loggedIn ? "/amigos" : "/conheca"} className={primary}>
      {loggedIn ? "Abrir o Brasa" : "Conhecer o Brasa"}
    </Link>
  );
}
