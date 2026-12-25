// Testes de RLS: o usuário A não lê nem escreve nada do usuário B, e vice-versa.
// Rodam contra o Supabase local: npm run test:rls
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { runReminders } from "../../src/lib/reminders";
import { localSupabase } from "./setup";

const { url, publishable, secret } = localSupabase();
const admin = createClient(url, secret, { auth: { persistSession: false } });
const PASSWORD = "senha-de-teste-123";
const tag = randomUUID().slice(0, 8);

type User = { id: string; email: string; db: SupabaseClient; programId?: string };
const A = {} as User;
const B = {} as User;

async function makeUser(u: User, name: string, username: string) {
  u.email = `rls-${username}@example.test`;
  const { data, error } = await admin.auth.admin.createUser({
    email: u.email,
    password: PASSWORD,
    email_confirm: true,
    user_metadata: { name, username },
  });
  if (error) throw error;
  u.id = data.user.id;
  u.db = createClient(url, publishable, { auth: { persistSession: false } });
  const { error: e2 } = await u.db.auth.signInWithPassword({ email: u.email, password: PASSWORD });
  if (e2) throw e2;
}

beforeAll(async () => {
  await makeUser(A, "Usuário A", `rls_a_${tag}`);
  await makeUser(B, "Usuário B", `rls_b_${tag}`);
  const { data, error } = await admin
    .from("programs")
    .insert({ user_id: A.id, data: { teste: true } })
    .select("id")
    .single();
  if (error) throw error;
  A.programId = data.id;
});

afterAll(async () => {
  for (const u of [A, B]) if (u.id) await admin.auth.admin.deleteUser(u.id);
});

const now = () => new Date().toISOString();

describe("perfis", () => {
  it("o gatilho cria o perfil com nome e usuário", async () => {
    const { data } = await A.db.from("profiles").select("name, username").single();
    expect(data).toEqual({ name: "Usuário A", username: `rls_a_${tag}` });
  });

  it("cada um vê só o próprio perfil", async () => {
    const { data } = await B.db.from("profiles").select("id");
    expect(data?.map((p) => p.id)).toEqual([B.id]);
  });

  it("edita o próprio nome, não o @usuário, e não edita o perfil do outro", async () => {
    expect(
      (await A.db.from("profiles").update({ name: "A novo" }).eq("id", A.id)).error,
    ).toBeNull();
    expect(
      (await A.db.from("profiles").update({ username: "trocado" }).eq("id", A.id)).error,
    ).not.toBeNull();
    const { data } = await B.db
      .from("profiles")
      .update({ name: "invadido" })
      .eq("id", A.id)
      .select();
    expect(data).toEqual([]);
  });
});

describe("programas", () => {
  it("A lê o próprio programa; B não vê nenhum (estado vazio)", async () => {
    expect((await A.db.from("programs").select("id")).data).toHaveLength(1);
    expect((await B.db.from("programs").select("id").maybeSingle()).data).toBeNull();
  });

  it("usuário não grava programa (só a service role)", async () => {
    const { error } = await B.db.from("programs").insert({ user_id: B.id, data: {} });
    expect(error).not.toBeNull();
  });
});

describe("treinos", () => {
  it("A grava e lê o próprio treino", async () => {
    const { error } = await A.db.from("workout_sessions").insert({
      program_id: A.programId,
      day_index: 0,
      user_id: A.id,
      checked: { "ua1-1": true },
      weights: { "ua1-1": "50" },
      updated_at: now(),
    });
    expect(error).toBeNull();
    expect((await A.db.from("workout_sessions").select("day_index")).data).toEqual([
      { day_index: 0 },
    ]);
  });

  it("B não lê, não altera e não apaga o treino de A", async () => {
    expect((await B.db.from("workout_sessions").select("*")).data).toEqual([]);
    const upd = await B.db
      .from("workout_sessions")
      .update({ notes: "x" })
      .eq("program_id", A.programId!)
      .select();
    expect(upd.data).toEqual([]);
    await B.db.from("workout_sessions").delete().eq("program_id", A.programId!);
    expect((await A.db.from("workout_sessions").select("day_index")).data).toHaveLength(1);
  });

  it("B não grava treino no programa de A, nem em nome de A", async () => {
    const asSelf = await B.db
      .from("workout_sessions")
      .insert({ program_id: A.programId, day_index: 1, user_id: B.id });
    expect(asSelf.error).not.toBeNull();
    const asA = await B.db
      .from("workout_sessions")
      .insert({ program_id: A.programId, day_index: 2, user_id: A.id });
    expect(asA.error).not.toBeNull();
  });

  it("A não passa o próprio treino para outro dono", async () => {
    const { error } = await A.db
      .from("workout_sessions")
      .update({ user_id: B.id })
      .eq("program_id", A.programId!)
      .eq("day_index", 0);
    expect(error).not.toBeNull();
  });

  it("última escrita vence: uma edição mais antiga é ignorada", async () => {
    const old = new Date(Date.now() - 60_000).toISOString();
    await A.db
      .from("workout_sessions")
      .update({ notes: "antiga", updated_at: old })
      .eq("day_index", 0);
    const { data } = await A.db
      .from("workout_sessions")
      .select("notes")
      .eq("day_index", 0)
      .single();
    expect(data?.notes).toBeNull();
  });
});

describe("registros diários, refeições, peso, bioimpedância, recordes e vitórias", () => {
  const today = "2026-12-01";
  const rows = (u: User): [string, Record<string, unknown>][] => [
    ["daily_logs", { user_id: u.id, date: today, water_cups: 3, updated_at: now() }],
    [
      "meal_choices",
      { user_id: u.id, date: today, slot: "cafe", option_index: 0, updated_at: now() },
    ],
    [
      "extra_foods",
      {
        id: randomUUID(),
        user_id: u.id,
        date: today,
        name: "fruta",
        kcal: 80,
        updated_at: now(),
      },
    ],
    ["body_weights", { user_id: u.id, date: today, kg: 81.4, updated_at: now() }],
    [
      "body_scans",
      {
        user_id: u.id,
        date: today,
        weight_kg: 81.55,
        fat_kg: 20.4,
        segments: { fat: { la: 1.2 }, muscle: { la: 3.1 } },
        updated_at: now(),
      },
    ],
    ["prs", { user_id: u.id, key: "squat", weight_kg: 72.5, date: today, updated_at: now() }],
    [
      "wins",
      { id: randomUUID(), user_id: u.id, date: today, text: "não pulei", updated_at: now() },
    ],
  ];

  it("cada um grava o seu e não enxerga o do outro", async () => {
    for (const [t, row] of rows(A)) expect((await A.db.from(t).insert(row)).error, t).toBeNull();
    for (const [t] of rows(A)) {
      expect((await B.db.from(t).select("*")).data, t).toEqual([]);
      expect((await A.db.from(t).select("*")).data, t).toHaveLength(1);
    }
  });

  it("ninguém grava em nome do outro", async () => {
    for (const [t, row] of rows(A))
      expect((await B.db.from(t).insert(row)).error, t).not.toBeNull();
  });
});

describe("fotos de perfil", () => {
  const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });

  it("A envia na própria pasta, não na de B; B não lê a de A", async () => {
    expect((await A.db.storage.from("avatars").upload(`${A.id}/avatar.png`, png)).error).toBeNull();
    expect(
      (await A.db.storage.from("avatars").upload(`${B.id}/avatar.png`, png)).error,
    ).not.toBeNull();
    expect(
      (await B.db.storage.from("avatars").download(`${A.id}/avatar.png`)).error,
    ).not.toBeNull();
  });
});

describe("zerar programa", () => {
  it("B não zera o programa de A", async () => {
    const { error } = await B.db.rpc("reset_program", {
      p_program: A.programId,
      p_start: "2027-01-04",
    });
    expect(error).not.toBeNull();
    const { data } = await A.db.from("workout_sessions").select("day_index").is("deleted_at", null);
    expect(data?.length).toBeGreaterThan(0);
  });

  it("A zera o próprio: registros saem da lista e o bloco recomeça", async () => {
    const day = "2026-11-20";
    await A.db.from("body_weights").upsert({ user_id: A.id, date: day, kg: 80, updated_at: now() });
    const { error } = await A.db.rpc("reset_program", {
      p_program: A.programId,
      p_start: "2027-01-04",
    });
    expect(error).toBeNull();
    for (const t of ["workout_sessions", "body_weights", "daily_logs", "wins"])
      expect((await A.db.from(t).select("*").is("deleted_at", null)).data, t).toEqual([]);
    const { data: st } = await A.db
      .from("program_state")
      .select("start_date")
      .eq("program_id", A.programId!)
      .single();
    expect(st?.start_date).toBe("2027-01-04");
    // Bioimpedância acompanha a pessoa, não o bloco: zerar não apaga.
    expect((await A.db.from("body_scans").select("date").is("deleted_at", null)).data).toHaveLength(
      1,
    );
    // Gravar de novo depois de zerar traz o registro de volta.
    await A.db
      .from("body_weights")
      .upsert(
        { user_id: A.id, date: day, kg: 79, updated_at: now(), deleted_at: null },
        { onConflict: "user_id,date" },
      );
    const { data: bw } = await A.db.from("body_weights").select("kg").is("deleted_at", null);
    expect(bw?.map((x) => Number(x.kg))).toEqual([79]);
  });
});

describe("sem login e sem cadastro público", () => {
  const anon = createClient(url, publishable, { auth: { persistSession: false } });

  it("visitante não lê nada", async () => {
    for (const t of ["profiles", "programs", "workout_sessions", "daily_logs", "prs"])
      expect((await anon.from(t).select("*")).data ?? [], t).toEqual([]);
  });

  it("cadastro cria o perfil com o usuário escolhido e o aceite dos termos", async () => {
    const username = `novo_${tag}`;
    const { data, error } = await anon.auth.signUp({
      email: `novo-${tag}@example.test`,
      password: PASSWORD,
      options: { data: { name: "Pessoa Nova", username, terms: "2026-12" } },
    });
    expect(error).toBeNull();
    const id = data.user!.id;
    const { data: p } = await admin
      .from("profiles")
      .select("name, username, terms_accepted_at")
      .eq("id", id)
      .single();
    expect(p).toMatchObject({ name: "Pessoa Nova", username });
    expect(p?.terms_accepted_at).not.toBeNull();
    await admin.auth.admin.deleteUser(id);
  });

  it("usuário repetido ou inválido no cadastro vira um gerado, sem falhar", async () => {
    const ids: string[] = [];
    for (const [i, username] of [`rls_a_${tag}`, "Inválido!"].entries()) {
      const { data, error } = await anon.auth.signUp({
        email: `dup${i}-${tag}@example.test`,
        password: PASSWORD,
        options: { data: { name: "Outra", username } },
      });
      expect(error).toBeNull();
      ids.push(data.user!.id);
      const { data: p } = await admin
        .from("profiles")
        .select("username")
        .eq("id", data.user!.id)
        .single();
      expect(p?.username).toMatch(/^dup\d/);
    }
    for (const id of ids) await admin.auth.admin.deleteUser(id);
  });
});

describe("@usuário gerado (ex.: entrou pelo Google)", () => {
  it("troca uma vez só; ninguém reabre a troca", async () => {
    const email = `google-${tag}@example.test`;
    const { data } = await admin.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
      user_metadata: { full_name: "Pessoa Google" },
    });
    const id = data.user!.id;
    const db = createClient(url, publishable, { auth: { persistSession: false } });
    await db.auth.signInWithPassword({ email, password: PASSWORD });

    const p0 = (await db.from("profiles").select("name, username_chosen").single()).data;
    expect(p0).toMatchObject({ name: "Pessoa Google", username_chosen: false });

    const novo = `escolhido_${tag}`;
    expect((await db.from("profiles").update({ username: novo }).eq("id", id)).error).toBeNull();
    const p1 = (await db.from("profiles").select("username, username_chosen").single()).data;
    expect(p1).toEqual({ username: novo, username_chosen: true });

    expect(
      (
        await db
          .from("profiles")
          .update({ username: `outro_${tag}` })
          .eq("id", id)
      ).error,
    ).not.toBeNull();
    expect(
      (await db.from("profiles").update({ username_chosen: false }).eq("id", id)).error,
    ).not.toBeNull();
    await admin.auth.admin.deleteUser(id);
  });
});

describe("trocar o programa ativo (montador)", () => {
  it("usuário comum não chama activate_program", async () => {
    const { error } = await A.db.rpc("activate_program", {
      p_user: A.id,
      p_data: { x: 1 },
      p_start: "2026-12-07",
    });
    expect(error).not.toBeNull();
  });

  it("o servidor troca numa transação: um ativo, o anterior guardado, estado criado", async () => {
    const { data: novo, error } = await admin.rpc("activate_program", {
      p_user: A.id,
      p_data: { version: 1, teste: "montador" },
      p_start: "2026-12-07",
    });
    expect(error).toBeNull();
    const { data: ativos } = await admin
      .from("programs")
      .select("id")
      .eq("user_id", A.id)
      .eq("is_active", true);
    expect(ativos?.map((p) => p.id)).toEqual([novo]);
    const { data: st } = await admin
      .from("program_state")
      .select("start_date")
      .eq("program_id", novo)
      .single();
    expect(st?.start_date).toBe("2026-12-07");
    expect(
      (await admin.from("programs").select("id").eq("id", A.programId!).single()).data,
    ).not.toBeNull();
  });
});

describe("excluir conta", () => {
  it("apagar o usuário leva junto perfil, programa e registros", async () => {
    const email = `apagar-${tag}@example.test`;
    const { data } = await admin.auth.admin.createUser({
      email,
      password: PASSWORD,
      email_confirm: true,
    });
    const id = data.user!.id;
    await admin.from("programs").insert({ user_id: id, data: { x: 1 } });
    await admin
      .from("wins")
      .insert({ id: randomUUID(), user_id: id, date: "2026-12-01", text: "x" });
    expect((await admin.auth.admin.deleteUser(id)).error).toBeNull();
    for (const t of ["profiles", "programs", "wins"])
      expect(
        (
          await admin
            .from(t)
            .select("*")
            .eq(t === "profiles" ? "id" : "user_id", id)
        ).data,
        t,
      ).toEqual([]);
  });
});

describe("amigos e ranking", () => {
  const range = { p_from: "2025-01-01", p_to: "2025-01-31" };
  const anon = () => createClient(url, publishable, { auth: { persistSession: false } });
  const ranking = async (u: User) => (await u.db.rpc("friend_ranking", range)).data ?? [];
  const share = (u: User, on: boolean) =>
    u.db.from("profiles").update({ share_ranking: on }).eq("id", u.id);

  beforeAll(async () => {
    // Um programa só para estes testes, com dois dias concluídos para B e um para A.
    for (const [u, days] of [
      [A, ["2025-01-02"]],
      [B, ["2025-01-03", "2025-01-05"]],
    ] as const) {
      const { data } = await admin
        .from("programs")
        .insert({ user_id: u.id, data: { teste: "ranking" }, is_active: false })
        .select("id")
        .single();
      for (const [n, d] of days.entries())
        await admin.from("workout_sessions").insert({
          program_id: data!.id,
          day_index: n,
          user_id: u.id,
          done_on: d,
          updated_at: now(),
        });
    }
  });

  it("ninguém grava amizade direto na tabela", async () => {
    const { error } = await A.db.from("friendships").insert({ requester: A.id, addressee: B.id });
    expect(error).not.toBeNull();
  });

  it("pedido pelo @usuário", async () => {
    const send = async (u: string) =>
      (await A.db.rpc("send_friend_request", { p_username: u })).data;
    expect(await send(`@rls_b_${tag}`)).toBe("sent");
    expect(await send(`rls_b_${tag}`)).toBe("pending");
    expect(await send(`rls_a_${tag}`)).toBe("self");
    expect(await send(`ninguem_${tag}`)).toBe("not_found");
    const kinds = async (u: User) =>
      ((await u.db.rpc("my_friends")).data ?? []).map((f: { kind: string }) => f.kind);
    expect(await kinds(A)).toEqual(["outgoing"]);
    // Quem pediu não vê o nome de quem ainda não aceitou; quem recebe vê o nome de quem pediu.
    expect((await A.db.rpc("my_friends")).data?.[0].name).toBeNull();
    expect((await B.db.rpc("my_friends")).data?.[0].name).toEqual(expect.any(String));
    expect(await kinds(B)).toEqual(["incoming"]);
  });

  it("ranking só para quem participa, e só com amigos aceitos", async () => {
    expect(await ranking(A)).toEqual([]);
    await share(A, true);
    await share(B, true);
    // Pedido ainda pendente: A vê só a si mesmo.
    expect((await ranking(A)).map((r: { username: string }) => r.username)).toEqual([
      `rls_a_${tag}`,
    ]);
    expect(
      (await B.db.rpc("respond_friend_request", { p_from: A.id, p_accept: true })).error,
    ).toBeNull();
    const rows = await ranking(A);
    expect(rows.map((r: { days: number; is_me: boolean }) => [r.days, r.is_me])).toEqual([
      [2, false],
      [1, true],
    ]);
    // O treino de B continua fechado para A; só a contagem aparece.
    expect((await A.db.from("workout_sessions").select("*").eq("user_id", B.id)).data).toEqual([]);
  });

  it("quem desliga o ranking some da lista dos amigos", async () => {
    await share(B, false);
    expect((await ranking(A)).map((r: { is_me: boolean }) => r.is_me)).toEqual([true]);
    expect(await ranking(B)).toEqual([]);
  });

  it("sem login não chama as funções", async () => {
    expect((await anon().rpc("friend_ranking", range)).error).not.toBeNull();
    expect((await anon().rpc("send_friend_request", { p_username: "x" })).error).not.toBeNull();
  });

  it("desfazer a amizade apaga dos dois lados", async () => {
    await B.db.rpc("remove_friend", { p_other: A.id });
    expect((await A.db.rpc("my_friends")).data).toEqual([]);
    expect((await A.db.from("friendships").select("*")).data).toEqual([]);
  });
});

describe("meta do mês em conjunto", () => {
  // Datas relativas a hoje: a função só aceita o dia atual, com um de folga.
  const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
  const today = day(0);
  const monday = day(-((new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7));
  const C = {} as User;
  type Row = { user_id: string; goal: number; days: number; week: string[]; is_me: boolean };
  const month = async (u: User): Promise<Row[]> =>
    (await u.db.rpc("friend_month", { p_today: today })).data ?? [];
  const goal = (u: User, n: number | null) =>
    u.db.from("profiles").update({ month_goal: n }).eq("id", u.id);
  const befriend = (a: User, b: User, status = "accepted") =>
    admin.from("friendships").insert({ requester: a.id, addressee: b.id, status });
  const done = [...new Set([today, day(-1), monday, day(-40)])];

  beforeAll(async () => {
    await makeUser(C, "Usuário C", `rls_c_${tag}`);
    await admin.from("friendships").delete().in("requester", [A.id, B.id]);
    const { data } = await admin
      .from("programs")
      .insert({ user_id: B.id, data: { teste: "meta" }, is_active: false })
      .select("id")
      .single();
    const row = { program_id: data!.id, user_id: B.id, updated_at: now() };
    const { error } = await admin.from("workout_sessions").insert([
      ...done.map((d, n) => ({ ...row, day_index: n, done_on: d, deleted_at: null })),
      // O mesmo dia de novo conta uma vez só; apagado não conta.
      { ...row, day_index: 20, done_on: today, deleted_at: null },
      { ...row, day_index: 21, done_on: day(1), deleted_at: null },
      { ...row, day_index: 22, done_on: day(-1), deleted_at: now() },
    ]);
    if (error) throw error;
  });
  afterAll(async () => {
    for (const u of [A, B]) await goal(u, null);
    await admin.from("friendships").delete().in("requester", [A.id, B.id]);
    if (C.id) await admin.auth.admin.deleteUser(C.id);
  });

  it("quem só está no ranking não mostra nem vê nada daqui", async () => {
    await befriend(A, B);
    for (const u of [A, B])
      await u.db.from("profiles").update({ share_ranking: true }).eq("id", u.id);
    expect(await month(A)).toEqual([]);
    await goal(A, 12);
    expect((await month(A)).map((r) => [r.is_me, r.goal])).toEqual([[true, 12]]);
    expect(await month(B)).toEqual([]);
    for (const u of [A, B])
      await u.db.from("profiles").update({ share_ranking: false }).eq("id", u.id);
  });

  it("com os dois participando, cada um vê os dias do mês e da semana do outro", async () => {
    await goal(B, 18);
    const [me, friend] = await month(A);
    expect([me.is_me, me.days, me.week]).toEqual([true, 0, []]);
    expect([friend.user_id, friend.goal, friend.is_me]).toEqual([B.id, 18, false]);
    const past = done.filter((d) => d <= today);
    expect(friend.days).toBe(past.filter((d) => d.slice(0, 7) === today.slice(0, 7)).length);
    expect(friend.week).toEqual(past.filter((d) => d >= monday).sort());
    expect(await month(B)).toHaveLength(2);
    // Os treinos em si continuam fechados.
    expect((await A.db.from("workout_sessions").select("*").eq("user_id", B.id)).data).toEqual([]);
  });

  it("amigo de amigo e pedido pendente não aparecem", async () => {
    await goal(C, 10);
    await befriend(B, C);
    expect((await month(A)).map((r) => r.user_id)).not.toContain(C.id);
    expect((await month(B)).map((r) => r.user_id)).toContain(C.id);
    await befriend(A, C, "pending");
    expect((await month(A)).map((r) => r.user_id)).not.toContain(C.id);
    expect((await month(C)).map((r) => r.user_id)).not.toContain(A.id);
  });

  it("sair some dos dois lados", async () => {
    await goal(B, null);
    expect((await month(A)).map((r) => r.is_me)).toEqual([true]);
    expect(await month(B)).toEqual([]);
  });

  it("não aceita outra data, sem login, meta absurda nem a meta de outra pessoa", async () => {
    const at = async (p_today: string | null) =>
      (await A.db.rpc("friend_month", { p_today })).error;
    for (const d of [day(-7), day(7), null]) expect(await at(d)).not.toBeNull();
    for (const d of [day(-1), day(1)]) expect(await at(d)).toBeNull();
    const anon = createClient(url, publishable, { auth: { persistSession: false } });
    expect((await anon.rpc("friend_month", { p_today: today })).error).not.toBeNull();
    for (const n of [0, 32]) expect((await goal(A, n)).error).not.toBeNull();
    await A.db.from("profiles").update({ month_goal: 5 }).eq("id", C.id);
    const { data } = await C.db.from("profiles").select("month_goal").single();
    expect(data?.month_goal).toBe(10);
  });
});

describe("convite por link", () => {
  const anon = () => createClient(url, publishable, { auth: { persistSession: false } });
  const code = async (u: User, p_new = false) =>
    (await u.db.rpc("my_invite", { p_new })).data?.[0].code as string;
  const accept = async (u: User, p_code: string) =>
    (await u.db.rpc("accept_invite", { p_code })).data;
  const kinds = async (u: User) =>
    ((await u.db.rpc("my_friends")).data ?? []).map((f: { kind: string }) => f.kind);
  const info = async (p_code: string, p_viewer?: string) =>
    (await admin.rpc("invite_info", { p_code, p_viewer })).data?.[0];
  const uses = async (u: User) =>
    (await admin.from("friend_invites").select("uses").eq("user_id", u.id).single()).data?.uses;
  // Limpa sem passar por remove_friend, que derruba o convite.
  const unfriend = () => admin.from("friendships").delete().in("requester", [A.id, B.id]);
  beforeAll(async () => void (await unfriend()));
  afterAll(async () => void (await unfriend()));

  it("ninguém lê a tabela; sem login não gera, não aceita e não descobre o nome", async () => {
    const c = await code(A);
    expect(c).toMatch(/^[0-9a-f]{32}$/);
    for (const db of [anon(), A.db, B.db]) {
      expect((await db.from("friend_invites").select("*")).data ?? []).toEqual([]);
      expect((await db.rpc("invite_info", { p_code: c })).error).not.toBeNull();
    }
    expect((await anon().rpc("my_invite")).error).not.toBeNull();
    expect((await anon().rpc("accept_invite", { p_code: c })).error).not.toBeNull();
  });

  it("o mesmo link até trocar; trocado, o antigo não vale", async () => {
    const old = await code(A);
    expect(await code(A)).toBe(old);
    const fresh = await code(A, true);
    expect(fresh).not.toBe(old);
    expect(await accept(B, old)).toBe("invalid");
    expect(await info(old)).toBeUndefined();
    expect(await kinds(B)).toEqual([]);
  });

  it("aceitar vira amizade dos dois lados e conta um uso só", async () => {
    await admin.from("profiles").update({ name: "Ana Souza" }).eq("id", A.id);
    const c = await code(A);
    // Só o primeiro nome vai para quem tem o link.
    expect(await info(c, B.id)).toEqual({ name: "Ana", username: `rls_a_${tag}`, state: "ok" });
    await admin.from("profiles").update({ name: "A" }).eq("id", A.id);
    expect(await accept(A, c)).toBe("self");
    expect(await accept(B, c)).toBe("accepted");
    expect(await accept(B, c)).toBe("already");
    expect([await kinds(A), await kinds(B)]).toEqual([["friend"], ["friend"]]);
    expect(await uses(A)).toBe(1);
    expect((await info(c, B.id))?.state).toBe("friend");
    expect((await info(c, A.id))?.state).toBe("self");
  });

  it("quem foi removido não volta pelo link antigo", async () => {
    const c = await code(A);
    await A.db.rpc("remove_friend", { p_other: B.id });
    expect(await accept(B, c)).toBe("invalid");
    expect(await kinds(A)).toEqual([]);
  });

  it("pedido parado, nas duas direções, vira amizade; cancelar pedido não derruba o link", async () => {
    const c = await code(A);
    for (const [from, to] of [
      [A, "b"],
      [B, "a"],
    ] as const) {
      const p_username = `rls_${to}_${tag}`;
      await from.db.rpc("send_friend_request", { p_username });
      await A.db.rpc("remove_friend", { p_other: B.id });
      expect(await code(A)).toBe(c);
      await from.db.rpc("send_friend_request", { p_username });
      expect(await accept(B, c)).toBe("accepted");
      expect(await kinds(A)).toEqual(["friend"]);
      await unfriend();
    }
  });

  it("vencido ou esgotado não vale, e o próximo pedido já traz outro", async () => {
    for (const patch of [{ expires_at: "2025-01-01" }, { uses: 20 }]) {
      const c = await code(A);
      await admin.from("friend_invites").update(patch).eq("user_id", A.id);
      expect(await accept(B, c)).toBe("invalid");
      expect(await info(c)).toBeUndefined();
      expect(await code(A)).not.toBe(c);
    }
    expect(await kinds(B)).toEqual([]);
  });
});

describe("publicações entre amigos", () => {
  // C é amigo de A; B não é amigo de ninguém.
  const C = {} as User;
  const jpg = new Blob([new Uint8Array([255, 216, 255, 224])], { type: "image/jpeg" });
  const post = randomUUID();
  const path = () => `${A.id}/${post}.jpg`;
  const feed = async (u: User) =>
    ((await u.db.rpc("friend_feed")).data ?? []) as {
      id: string;
      likes: number;
      liked: boolean;
      liked_by: string[];
      comments: number;
    }[];

  beforeAll(async () => {
    await makeUser(C, "Usuário C", `rls_c_${tag}`);
    await A.db.rpc("send_friend_request", { p_username: `rls_c_${tag}` });
  });
  afterAll(async () => {
    await admin.storage.from("posts").remove([path()]);
    if (C.id) await admin.auth.admin.deleteUser(C.id);
  });

  it("publica em nome próprio, com foto na própria pasta", async () => {
    expect((await A.db.storage.from("posts").upload(path(), jpg)).error).toBeNull();
    expect((await B.db.storage.from("posts").upload(`${A.id}/x.jpg`, jpg)).error).not.toBeNull();
    const row = { id: post, user_id: A.id, caption: "Treino feito", photo_path: path() };
    expect((await A.db.from("posts").insert({ ...row, photo_ratio: 0.8 })).error).toBeNull();
    expect(
      (await B.db.from("posts").insert({ user_id: A.id, caption: "em nome de A" })).error,
    ).not.toBeNull();
    // Nem aponta para a foto de outra pessoa, nem escolhe a data, nem publica vazio.
    for (const bad of [
      { caption: "x", photo_path: `${A.id}/outra.jpg`, photo_ratio: 1 },
      { caption: "x", created_at: "2030-01-01" },
      { workout: "Upper A" },
    ])
      expect((await B.db.from("posts").insert({ user_id: B.id, ...bad })).error).not.toBeNull();
  });

  it("pedido pendente ainda não vê; amigo aceito vê; quem não é amigo não vê nada", async () => {
    expect(await feed(C)).toEqual([]);
    expect((await C.db.storage.from("posts").download(path())).error).not.toBeNull();
    await C.db.rpc("respond_friend_request", { p_from: A.id, p_accept: true });

    expect((await feed(C)).map((x) => x.id)).toEqual([post]);
    expect((await C.db.storage.from("posts").download(path())).error).toBeNull();

    expect(await feed(B)).toEqual([]);
    expect((await B.db.from("posts").select("*").eq("id", post)).data).toEqual([]);
    expect((await B.db.storage.from("posts").download(path())).error).not.toBeNull();
    expect((await B.db.storage.from("posts").createSignedUrl(path(), 60)).error).not.toBeNull();
  });

  it("foto sem publicação não abre nem para o amigo", async () => {
    const loose = `${A.id}/solta.jpg`;
    await A.db.storage.from("posts").upload(loose, jpg);
    expect((await C.db.storage.from("posts").download(loose)).error).not.toBeNull();
    await A.db.storage.from("posts").remove([loose]);
  });

  it("foto de perfil: o amigo vê, os outros não", async () => {
    const av = `${A.id}/avatar-amigos.png`;
    const png = new Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" });
    await A.db.storage.from("avatars").upload(av, png);
    await A.db.from("profiles").update({ avatar_path: av }).eq("id", A.id);
    expect((await C.db.rpc("friend_avatars")).data).toEqual([{ user_id: A.id, avatar_path: av }]);
    expect((await C.db.storage.from("avatars").download(av)).error).toBeNull();
    expect((await B.db.rpc("friend_avatars")).data).toEqual([]);
    expect((await B.db.storage.from("avatars").download(av)).error).not.toBeNull();
  });

  it("reage e comenta só quem vê, e só em nome próprio", async () => {
    const like = (u: User, as: User) =>
      u.db.from("post_likes").insert({ post_id: post, user_id: as.id });
    const say = (u: User, as: User, body = "Mandou bem") =>
      u.db.from("post_comments").insert({ post_id: post, user_id: as.id, body });
    expect((await like(C, C)).error).toBeNull();
    expect((await say(C, C)).error).toBeNull();
    for (const r of [like(B, B), say(B, B), like(C, A), say(C, A), say(C, C, "   ")])
      expect((await r).error).not.toBeNull();

    const [mine] = await feed(A);
    expect([mine.likes, mine.liked, mine.liked_by, mine.comments]).toEqual([
      1,
      false,
      ["Usuário C"],
      1,
    ]);
    const thread = async (u: User) => (await u.db.rpc("post_thread", { p_post: post })).data ?? [];
    expect((await thread(A)).map((c: { can_delete: boolean }) => c.can_delete)).toEqual([true]);
    expect(await thread(B)).toEqual([]);
    expect((await B.db.from("post_comments").select("*")).data).toEqual([]);
    expect((await B.db.from("post_likes").select("*")).data).toEqual([]);
  });

  it("ninguém muda nem apaga a publicação do outro", async () => {
    expect(
      (await C.db.from("posts").update({ caption: "trocada" }).eq("id", post)).error,
    ).not.toBeNull();
    expect((await C.db.from("posts").delete().eq("id", post).select()).data).toEqual([]);
    await C.db.storage.from("posts").remove([path()]);
    expect((await A.db.storage.from("posts").download(path())).error).toBeNull();
  });

  it("sem login não lê nada", async () => {
    const anon = createClient(url, publishable, { auth: { persistSession: false } });
    expect((await anon.rpc("friend_feed")).error).not.toBeNull();
    expect((await anon.from("posts").select("*")).error).not.toBeNull();
    expect((await anon.storage.from("posts").download(path())).error).not.toBeNull();
  });

  it("desfazer a amizade fecha as publicações e apaga o que ficou do outro", async () => {
    await C.db.rpc("remove_friend", { p_other: A.id });
    expect(await feed(C)).toEqual([]);
    expect((await C.db.storage.from("posts").download(path())).error).not.toBeNull();
    const [mine] = await feed(A);
    expect([mine.likes, mine.comments]).toEqual([0, 0]);
  });

  it("no máximo 20 publicações por dia", async () => {
    const rows = Array.from({ length: 21 }, (_, n) => ({ user_id: B.id, caption: `n ${n}` }));
    for (const r of rows.slice(0, 20))
      expect((await B.db.from("posts").insert(r)).error).toBeNull();
    expect((await B.db.from("posts").insert(rows[20])).error).not.toBeNull();
  });
});

describe("aviso de erros", () => {
  const anon = createClient(url, publishable, { auth: { persistSession: false } });
  const marca = `teste ${tag}`;
  const send = (db: SupabaseClient, message: string) =>
    db.rpc("report_error", { p_source: "teste", p_message: message, p_path: "/x" });
  const rows = async () =>
    (await admin.from("app_errors").select("*").like("message", `${marca}%`)).data ?? [];
  afterAll(async () => {
    await admin.from("app_errors").delete().eq("source", "teste");
  });

  it("qualquer um avisa, até sem login; o repetido no mesmo minuto não grava de novo", async () => {
    expect((await send(anon, marca)).error).toBeNull();
    expect((await send(A.db, marca)).error).toBeNull();
    const all = await rows();
    expect(all).toHaveLength(1);
    expect(all[0].times).toBe(1);
    await admin
      .from("app_errors")
      .update({ last_seen: "2026-01-01" })
      .eq("fingerprint", all[0].fingerprint);
    await send(anon, marca);
    expect((await rows())[0].times).toBe(2);
  });

  it("ninguém lê, escreve nem apaga direto na tabela", async () => {
    for (const db of [anon, A.db]) {
      expect((await db.from("app_errors").select("*")).error).not.toBeNull();
      expect(
        (await db.from("app_errors").insert({ fingerprint: "x", source: "x", message: "x" })).error,
      ).not.toBeNull();
      expect((await db.from("app_errors").delete().eq("source", "teste")).error).not.toBeNull();
    }
  });

  it("corta texto grande e para em 50 erros diferentes por dia", async () => {
    expect((await send(anon, `${marca} ${"a".repeat(5000)}`)).error).toBeNull();
    expect((await rows()).every((r) => r.message.length <= 300)).toBe(true);
    for (let n = 0; n < 55; n++) await send(anon, `${marca} n${n}`);
    // Só os de hoje: o limite é por dia, e o banco local pode ter erros mais antigos.
    const { count } = await admin
      .from("app_errors")
      .select("*", { count: "exact", head: true })
      .gt("first_seen", new Date(Date.now() - 864e5).toISOString());
    expect(count).toBeLessThanOrEqual(50);
  });
});

describe("correções da auditoria", () => {
  it("foto de perfil só na própria pasta: não dá para apontar para a de outra pessoa", async () => {
    const bad = await A.db
      .from("profiles")
      .update({ avatar_path: `${B.id}/avatar-1.jpg` })
      .eq("id", A.id);
    expect(bad.error).not.toBeNull();
    for (const p of [`${A.id}/../${B.id}/a.jpg`, `${A.id}/${"x".repeat(200)}.jpg`])
      expect(
        (await A.db.from("profiles").update({ avatar_path: p }).eq("id", A.id)).error,
      ).not.toBeNull();
    const ok = await A.db
      .from("profiles")
      .update({ avatar_path: `${A.id}/avatar-1.jpg` })
      .eq("id", A.id);
    expect(ok.error).toBeNull();
    await A.db.from("profiles").update({ avatar_path: null }).eq("id", A.id);
  });

  it("tentativas de login: só o servidor mexe", async () => {
    const anon = createClient(url, publishable, { auth: { persistSession: false } });
    for (const db of [anon, A.db]) {
      expect((await db.rpc("login_allowed", { p_account: "x", p_ip: "y" })).error).not.toBeNull();
      expect(
        (await db.rpc("login_result", { p_account: "x", p_ip: "y", p_ok: true })).error,
      ).not.toBeNull();
      expect((await db.from("login_failures").select("*")).error).not.toBeNull();
    }
  });

  it("5 erros da mesma conta e rede bloqueiam; acertar libera", async () => {
    const k = { p_account: `conta-${tag}`, p_ip: `ip-${tag}` };
    const allowed = async () => (await admin.rpc("login_allowed", k)).data;
    expect(await allowed()).toBe(true);
    for (let n = 0; n < 5; n++) await admin.rpc("login_result", { ...k, p_ok: false });
    expect(await allowed()).toBe(false);
    // Outra rede ainda entra na mesma conta (ninguém tranca a conta do outro sozinho).
    expect((await admin.rpc("login_allowed", { ...k, p_ip: `outra-${tag}` })).data).toBe(true);
    await admin.rpc("login_result", { ...k, p_ok: true });
    expect(await allowed()).toBe(true);
  });

  it("campos com limite e treino sem data no futuro", async () => {
    const pr = (reps: number) =>
      A.db.from("prs").upsert({
        user_id: A.id,
        key: `t${tag}`.slice(0, 30),
        weight_kg: 50,
        reps,
        date: "2026-12-01",
      });
    expect((await pr(-1)).error).not.toBeNull();
    expect((await pr(5000)).error).not.toBeNull();
    expect((await pr(8)).error).toBeNull();
    const big = Object.fromEntries(Array.from({ length: 9000 }, (_, n) => [`k${n}`, "123456"]));
    const ws = (patch: Record<string, unknown>) =>
      A.db.from("workout_sessions").upsert({
        program_id: A.programId,
        day_index: 20,
        user_id: A.id,
        updated_at: now(),
        ...patch,
      });
    expect((await ws({ weights: big })).error).not.toBeNull();
    const future = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
    expect((await ws({ done_on: future })).error).not.toBeNull();
    expect((await ws({ done_on: new Date().toISOString().slice(0, 10) })).error).toBeNull();
  });
});

describe("lembrete de treino", () => {
  const ep = (n: string) => `https://fcm.googleapis.com/fcm/send/${tag}-${n}`;
  const keys = { p256dh: "B".repeat(87), auth: "a".repeat(22) };
  const save = (db: SupabaseClient, endpoint: string, over: Record<string, unknown> = {}) =>
    db.rpc("save_push_device", {
      p_endpoint: endpoint,
      p_p256dh: keys.p256dh,
      p_auth: keys.auth,
      p_tz: "America/Sao_Paulo",
      p_remind_at: "18:00:00",
      p_days: [1, 2, 3, 4, 5],
      p_enabled: true,
      ...over,
    });

  it("cadastra o próprio aparelho; o outro usuário não vê nem apaga", async () => {
    expect((await save(A.db, ep("a1"))).error).toBeNull();
    expect((await A.db.from("push_devices").select("endpoint")).data).toHaveLength(1);
    expect((await B.db.from("push_devices").select("endpoint")).data).toEqual([]);
    await B.db.from("push_devices").delete().eq("endpoint", ep("a1"));
    expect((await A.db.from("push_devices").select("endpoint")).data).toHaveLength(1);
    // Escrita só pela função: nada direto na tabela, e visitante sem login não entra.
    const direct = await A.db
      .from("push_devices")
      .insert({ user_id: A.id, endpoint: ep("x"), ...keys });
    expect(direct.error).not.toBeNull();
    const anon = createClient(url, publishable, { auth: { persistSession: false } });
    expect((await save(anon, ep("anon"))).error).not.toBeNull();
    expect((await anon.from("push_devices").select("*")).error).not.toBeNull();
  });

  it("só aceita endereços dos serviços de aviso dos navegadores (sem SSRF)", async () => {
    for (const bad of [
      "http://fcm.googleapis.com/fcm/send/x",
      "https://evil.example.com/x",
      "https://fcm.googleapis.com.evil.com/x",
      "https://169.254.169.254/latest/meta-data",
      "https://localhost:54321/x",
      "https://fcm.googleapis.com/",
      "https://maps.google.com/api/geocode",
      "https://jmt17.google.com/other/path",
      `https://jmt17.google.com/fcm/send/${"x".repeat(700)}`,
    ])
      expect((await save(A.db, bad)).error, bad).not.toBeNull();
    for (const ok of [
      "https://updates.push.services.mozilla.com/wpush/v2/abc",
      "https://web.push.apple.com/QAbc",
      "https://jmt17.google.com/fcm/send/abc:APA91b",
      "https://wns2-par02p.notify.windows.com/w/?token=abc",
    ])
      expect((await save(A.db, ok)).error, ok).toBeNull();
    await A.db.from("push_devices").delete().neq("endpoint", ep("a1"));
  });

  it("valida horário, dias e fuso; no máximo 5 aparelhos por pessoa", async () => {
    expect((await save(A.db, ep("d"), { p_days: [7] })).error).not.toBeNull();
    expect((await save(A.db, ep("d"), { p_tz: "x; drop table" })).error).not.toBeNull();
    expect((await save(A.db, ep("d"), { p_remind_at: "25:00:00" })).error).not.toBeNull();
    for (let n = 0; n < 4; n++) expect((await save(A.db, ep(`m${n}`))).error).toBeNull();
    expect((await save(A.db, ep("m4"))).error).not.toBeNull(); // o 6º
    expect((await save(A.db, ep("m0"), { p_remind_at: "19:30:00" })).error).toBeNull(); // o mesmo
    await A.db.from("push_devices").delete().neq("endpoint", ep("a1"));
  });

  it("o mesmo aparelho que troca de conta passa para a nova; horário novo vale de novo hoje", async () => {
    const e = ep("troca");
    await save(A.db, e);
    await admin.from("push_devices").update({ last_sent: "2026-12-18" }).eq("endpoint", e);
    await save(A.db, e, { p_enabled: false });
    const same = await admin.from("push_devices").select("last_sent").eq("endpoint", e).single();
    expect(same.data?.last_sent).toBe("2026-12-18");
    await save(A.db, e, { p_remind_at: "20:00:00" });
    const moved = await admin.from("push_devices").select("last_sent").eq("endpoint", e).single();
    expect(moved.data?.last_sent).toBeNull();
    await save(B.db, e);
    expect(
      (await admin.from("push_devices").select("user_id").eq("endpoint", e).single()).data?.user_id,
    ).toBe(B.id);
    expect((await A.db.from("push_devices").select("endpoint").eq("endpoint", e)).data).toEqual([]);
    await B.db.from("push_devices").delete().eq("endpoint", e);
  });

  it("envia na hora, uma vez por dia, só a quem não treinou, e tira o aparelho que cancelou", async () => {
    await admin.from("push_devices").delete().in("user_id", [A.id, B.id]);
    const sent: string[] = [];
    const send = async (to: { endpoint: string }) => {
      sent.push(to.endpoint);
      if (to.endpoint.endsWith("-sumiu")) return { gone: true };
    };
    await save(A.db, ep("A"));
    await save(B.db, ep("B"));
    await save(B.db, ep("sumiu"));
    // Sexta 18/12/2026, 18:10 em Brasília. B já treinou hoje.
    const now = new Date("2026-12-18T21:10:00Z");
    await admin.from("workout_sessions").upsert({
      program_id: A.programId,
      day_index: 22,
      user_id: A.id,
      done_on: "2026-12-18",
      updated_at: new Date().toISOString(),
    });
    // O usuário A treinou: o lembrete do A não sai. O B (sem treino) recebe nos dois aparelhos.
    const r1 = await runReminders(admin, send, now);
    expect(sent.filter((x) => x.includes(tag)).sort()).toEqual([ep("B"), ep("sumiu")].sort());
    expect(r1.skipped).toBeGreaterThanOrEqual(1);
    expect(
      (await admin.from("push_devices").select("endpoint").eq("endpoint", ep("sumiu"))).data,
    ).toEqual([]);
    // Segunda rodada, 10 minutos depois: ninguém recebe de novo.
    sent.length = 0;
    await runReminders(admin, send, new Date(now.getTime() + 10 * 60_000));
    expect(sent.filter((x) => x.includes(tag))).toEqual([]);
    // Fora do horário e fim de semana: nada.
    await admin.from("push_devices").update({ last_sent: null }).in("user_id", [A.id, B.id]);
    await runReminders(admin, send, new Date("2026-12-18T20:00:00Z")); // 17:00
    await runReminders(admin, send, new Date("2026-12-19T21:10:00Z")); // sábado
    expect(sent.filter((x) => x.includes(tag))).toEqual([]);
    await admin
      .from("workout_sessions")
      .delete()
      .eq("program_id", A.programId!)
      .eq("day_index", 22);
    await admin.from("push_devices").delete().in("user_id", [A.id, B.id]);
  });
});
