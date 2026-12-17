// Página pública de entrada: o que é o Brasa e como começar. Quem abre o link sem estar logado
// cai aqui (proxy.ts). A prévia do app usa os mesmos componentes das telas, com dados de exemplo.
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { MetricRow } from "@/components/MetricRow";
import { MusclePair, MuscleThumb } from "@/components/MuscleFigure";
import { Icon } from "@/components/ui/Icon";
import { cx } from "@/components/ui/primitives";
import type { MuscleGroup } from "@/domain/program/schema";

export const metadata: Metadata = {
  title: "Treino em blocos de 4 semanas",
  description:
    "Monte o treino no app, anote a carga de cada série e acompanhe a evolução. Funciona na academia mesmo sem sinal.",
};

const cta =
  "press inline-flex min-h-[52px] items-center justify-center rounded-xl px-6 text-lg font-bold";

export default function Conheca() {
  return (
    <div className="mx-auto w-full max-w-[1120px] px-5 pt-[calc(var(--safe-t)+16px)] pb-[calc(var(--safe-b)+40px)] md:px-8">
      <header className="flex items-center justify-between gap-4">
        <Logo />
        <nav className="flex items-center gap-1" aria-label="Conta">
          <Link href="/login" className="press px-3 py-2 text-sm font-semibold text-ink-2">
            Entrar
          </Link>
          <Link
            href="/cadastro"
            className="press inline-flex h-11 items-center rounded-xl bg-ink px-4 text-sm font-bold text-bg"
          >
            Criar conta
          </Link>
        </nav>
      </header>

      <section className="grid items-center gap-12 pt-12 pb-20 md:grid-cols-[1.05fr_1fr] md:gap-10 md:pt-16">
        <div className="grid content-center gap-6">
          <h1 className="display text-[clamp(52px,14vw,76px)] text-balance">
            Monte o treino. Anote a carga. Veja a evolução
          </h1>
          <p className="max-w-[34ch] text-lg text-ink-2">
            O Brasa monta um bloco de 4 semanas para os dias que você tem, sugere a carga de cada
            série e funciona na academia mesmo sem sinal.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/cadastro" className={cx(cta, "bg-acc text-on-acc")}>
              Criar conta grátis
            </Link>
            <Link href="/login" className={cx(cta, "text-ink-2")}>
              Já tenho conta
            </Link>
          </div>
        </div>
        <Phone />
      </section>

      <section className="grid gap-x-10 gap-y-8 md:grid-cols-2" aria-label="O que o app faz">
        <Feature
          title="Monta o treino para você"
          body="Responda poucas perguntas: objetivo, nível, quantos dias e quanto tempo. O app sugere um modelo e você ajusta as fichas com mais de 100 exercícios, ou cria os seus."
        >
          <ul className="grid gap-2 text-sm">
            {[
              ["Superior / Inferior", "4 dias"],
              ["Inferior / Superior + glúteo", "5 dias"],
              ["Corpo inteiro", "2 ou 3 dias"],
              ["ABC", "3 ou 6 dias"],
            ].map(([n, d]) => (
              <li
                key={n}
                className="flex items-baseline justify-between gap-3 border-b border-line pb-2"
              >
                <b className="font-semibold">{n}</b>
                <span className="text-mute">{d}</span>
              </li>
            ))}
          </ul>
        </Feature>
        <Feature
          title="Diz quanto pegar"
          body="Cada série mostra a carga da última vez e a sugerida para hoje, pelo esforço que você marcou. Recorde novo aparece na hora."
        >
          <div className="grid gap-2">
            <SetPreview n={1} kg="62,5" done />
            <SetPreview n={2} kg="62,5" done />
            <SetPreview n={3} kg="65" />
          </div>
        </Feature>
        <Feature
          title="Funciona sem sinal"
          body="Instale na tela inicial do celular. Sem internet, tudo fica salvo no aparelho e sobe sozinho quando a conexão volta."
        >
          <div className="flex items-center gap-3 text-sm">
            <span className="size-2 rounded-full bg-[#FBBF24]" />
            <span className="text-ink-2">Sem internet · salvo no aparelho</span>
          </div>
        </Feature>
        <Feature
          title="Comida e corpo no mesmo lugar"
          body="Metas de calorias e macros calculadas pelo seu perfil, registro de água e passos, e a bioimpedância do mês ao lado do treino."
        >
          <div className="grid gap-1">
            <MetricRow label="Calorias" value={1980} max={2600} text="1.980" sub="faltam 620" />
            <MetricRow label="Proteína" value={118} max={150} text="118 g" sub="faltam 32" />
          </div>
        </Feature>
      </section>

      <section className="grid gap-8 py-20" aria-labelledby="comecar">
        <h2 id="comecar" className="text-[30px]">
          Como começar
        </h2>
        <ol className="grid gap-6 md:grid-cols-3">
          {[
            ["Crie a conta", "Com e-mail e senha. Leva um minuto."],
            [
              "Conte sobre você",
              "Sexo, idade, altura, peso, objetivo e nível. O app calcula as metas.",
            ],
            ["Escolha os dias", "Confira as fichas, troque o que quiser e comece na segunda."],
          ].map(([t, b], n) => (
            <li key={t} className="grid content-start gap-2 border-t border-line-2 pt-4">
              <span className="display text-[44px]">{n + 1}</span>
              <b className="text-lg">{t}</b>
              <p className="text-mute">{b}</p>
            </li>
          ))}
        </ol>
        <Link href="/cadastro" className={cx(cta, "justify-self-start bg-acc text-on-acc")}>
          Criar conta grátis
        </Link>
      </section>

      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-line pt-6 text-sm text-mute">
        <span>Brasa · feito para treinar entre amigos</span>
        <span className="flex gap-4">
          <Link href="/termos" className="hover:text-ink-2">
            Termos
          </Link>
          <Link href="/privacidade" className="hover:text-ink-2">
            Privacidade
          </Link>
        </span>
      </footer>
    </div>
  );
}

function Logo() {
  return (
    <>
      <Image
        src="/brand/brasa-horizontal.svg"
        alt="Brasa"
        width={128}
        height={32}
        priority
        className="light:hidden"
      />
      <Image
        src="/brand/brasa-horizontal-light.svg"
        alt="Brasa"
        width={128}
        height={32}
        className="hidden light:block"
      />
    </>
  );
}

function Feature({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <article className="grid content-start gap-5 border-t border-line pt-5 pb-4">
      <div className="grid gap-2">
        <h3 className="text-xl">{title}</h3>
        <p className="text-mute">{body}</p>
      </div>
      {children}
    </article>
  );
}

function SetPreview({ n, kg, done }: { n: number; kg: string; done?: boolean }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_96px] gap-2">
      <span className="flex min-h-12 items-center gap-3">
        <span
          className={cx(
            "grid size-6 place-items-center rounded-md border-2",
            done ? "border-acc bg-acc" : "border-dim",
          )}
        >
          {done ? <Icon name="check" size={16} strokeWidth={3} className="text-on-acc" /> : null}
        </span>
        <span className={cx("grid leading-tight", done && "text-mute")}>
          <span className="text-sm font-semibold">Série {n}</span>
          <small className="text-xs text-mute">8 reps · RPE 8</small>
        </span>
      </span>
      <span className="flex items-center justify-end gap-1 rounded-xl bg-card-2 px-3 text-lg font-bold tabular-nums">
        {kg} <small className="text-xs font-semibold text-mute">kg</small>
      </span>
    </div>
  );
}

const DAYS = [
  ["seg", 7],
  ["ter", 8],
  ["qua", 9],
  ["qui", 10],
  ["sex", 11],
  ["sáb", 12],
  ["dom", 13],
] as const;

const PREVIEW: { name: string; g: MuscleGroup; sets: string }[] = [
  { name: "Supino reto com barra", g: "Peito", sets: "4 × 6–8" },
  { name: "Remada curvada", g: "Costas", sets: "4 × 8" },
  { name: "Desenvolvimento com halteres", g: "Ombros", sets: "3 × 10" },
];

/** Prévia do app: a tela de Treinos com dados de exemplo, dentro de um celular. */
function Phone() {
  return (
    <div
      className="mx-auto w-full max-w-[360px] rounded-[44px] border border-line-2 bg-bg p-3 shadow-[var(--shadow-float)]"
      role="img"
      aria-label="Prévia da tela de treinos do Brasa"
    >
      <div className="grid gap-5 overflow-hidden rounded-[34px] bg-bg px-4 pt-5 pb-6" aria-hidden>
        <b className="text-[26px] font-bold">Treinos</b>
        <div className="grid grid-cols-7 text-center text-xs text-mute">
          {DAYS.map(([d, n]) => (
            <span key={d} className="grid justify-items-center gap-1.5">
              {d}
              <b
                className={cx(
                  "grid size-8 place-items-center rounded-full text-sm",
                  n === 9 ? "bg-ink text-bg" : "text-ink-2",
                )}
              >
                {n}
              </b>
            </span>
          ))}
        </div>
        <div className="grid gap-4">
          <div className="flex items-end justify-between gap-3">
            <div className="grid gap-1">
              <small className="text-sm text-mute">Treino de hoje, semana 2</small>
              <b className="display text-[44px] whitespace-nowrap">Superior A</b>
            </div>
            <MusclePair groups={["Peito", "Costas", "Ombros"]} className="h-[104px]" />
          </div>
          <ul className="grid">
            {PREVIEW.map((e) => (
              <li
                key={e.name}
                className="grid grid-cols-[40px_1fr_auto] items-center gap-3 border-t border-line py-2"
              >
                <MuscleThumb group={e.g} size="sm" />
                <span className="grid leading-tight">
                  <b className="text-sm font-semibold">{e.name}</b>
                  <small className="text-xs text-mute">{e.g}</small>
                </span>
                <span className="text-xs font-semibold text-ink-2">{e.sets}</span>
              </li>
            ))}
          </ul>
          <span className="inline-flex min-h-12 items-center justify-center rounded-xl bg-acc font-bold text-on-acc">
            Continuar treino
          </span>
        </div>
      </div>
    </div>
  );
}
