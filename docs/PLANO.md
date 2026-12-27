# Plano do site (seção 9 do prompt)

Status: **aguardando aprovação**. Nenhum código escrito ainda.

## Decisões já tomadas (respostas de 30/11/2026)

| Tema | Decisão |
|---|---|
| Prazo | Sem prazo. Projeto de estudo e de uso. O Guilherme usa o app antigo enquanto isso. |
| Repositório | `github.com/guicoelhoo/app_academia`, clonado em `C:\Users\coelh\projetos\app_academia` |
| Custos | Tudo no plano gratuito: Supabase Free e Vercel Hobby |
| Usuários | Foco no Guilherme (usuário `guicoelhoo`; e-mail guardado fora do repositório). A Larissa entra depois. |
| Técnico | **Sai a voz do técnico.** Sem `coachReply`, sem `coachLine` e sem "volte ao chat". O app registra e mostra os dados. |
| Treino perdido | Só um treino recuperado por dia (corrige um bug do legado) |
| Autorregulação | Uma regra só: 3 "Brutal" seguidos dão −10% na carga sugerida e 3 "Fácil" seguidos dão +5%. A regra dos 2,5 kg sai junto com o check-in do técnico. |
| Deload | Validado pelo total de séries da semana, entre 50 e 60%. Hoje dá 57%. |
| Programa | Fica como está (`legacy/program2.json`) |
| Nome | Uma palavra, com impacto. As propostas vêm da skill de logo. |
| Plugins | `unslop` e `logo-design` instalados com escopo local nesta pasta |
| Testes de RLS (B) | Supabase local com Docker Desktop, instalado pelo usuário. Os testes nunca tocam o banco de produção. |
| Ficha em Word (C) | Entra depois, como botão "Baixar ficha para imprimir" (fase 2 do produto) |
| Check-in (A) | Sem resposta ainda. Por padrão vira diário semanal com resumo em números. |
| Plano aprovado | 30/11/2026 |
| Novos usuários (02/12/2026) | **Cadastro aberto para amigos.** E-mail pelo SMTP padrão do Supabase (poucos usuários; limite de ~2 e-mails/hora aceito). Login com Google entra; Apple não (exige conta paga de desenvolvedor). O treino é **montado no app** (editor + modelos prontos, com dicas por sexo como sugestão); sem leitura de PDF por IA (custo). Exercícios com **figura do músculo destacado** desenhada pelo app; biblioteca inicial de ~120 exercícios + exercícios próprios. **Ranking entre amigos** (dias treinados), opcional por pessoa. Ordem: cadastro e importação antes da nova cara. |
| Offline (fase 6, 01/12/2026) | **Sem Dexie e sem Serwist.** O store (Zustand) continua sendo a fonte das telas; o aparelho guarda uma cópia da conta e dos registros e a fila de envios (`idb-keyval`, em `src/offline/`). O Serwist para Turbopack não suporta `cacheComponents`, então o service worker é próprio (`public/sw.js`). Ver a seção 6. |

### Como as regras do técnico ficam sem o técnico
Elas continuam como **funções do app**, com texto neutro e informativo:

- **Autorregulação:** a carga sugerida aparece como placeholder em cada série, com um aviso curto, por exemplo "Carga sugerida −10%: os 3 últimos treinos foram marcados como Brutal".
- **Séries puladas:** na primeira tentativa de finalizar aparece "Ficaram 4 séries sem marcar. Quer anotar o motivo?". Na segunda, o treino conclui.
- **Dor:** se o último treino marcou dor, aparece um lembrete para trocar o movimento por uma variação sem dor. Se passar de uma semana, a orientação é procurar um fisioterapeuta.
- **Dor muscular ≥ 8:** aviso para baixar 1 ponto de RPE e cortar a última série.
- **Recorde automático, ofensiva, recuperar treino perdido e deload:** sem mudança.
- **Check-in de domingo:** vira um **diário semanal** com as 3 perguntas e um resumo automático em números (treinos feitos, sono, proteína, recordes), sem frase de técnico. *Ver a pergunta A no fim.*

---

## 1. Multiusuário desde já

- **Nada no código sabe quem é o Guilherme.** Nome, metas, fichas, calendário, macros e refeições vêm de duas fontes:
  - a linha do usuário em `programs`, com o JSON do programa;
  - a linha dele em `profiles`.
- O PROGRAM tem um **schema Zod único** (`src/domain/program/schema.ts`). Ele valida o seed do Guilherme e, no futuro, o da Larissa.
- O shell do app carrega `profile` e `activeProgram` uma vez e os guarda no Zustand e no Dexie. As telas recebem o programa por parâmetro e nunca o importam como constante.
- **Sem programa (Larissa nesta fase):**
  - o layout detecta `activeProgram === null` e mostra um `EmptyState` de tela inteira: "Seu programa está sendo preparado", com avatar, nome e botão de sair;
  - a navegação mostra só Perfil;
  - nenhuma consulta de treino roda, então não há erro possível;
  - a RLS garante que ela não lê nada do Guilherme, mesmo que o front tente.
- **Login por e-mail ou por usuário.**
  - O campo aceita o e-mail ou o nome de usuário (ex.: `guicoelhoo`).
  - Quando não há "@", uma server action busca o e-mail pelo `profiles.username` com a service role e faz o `signInWithPassword` **no servidor**.
  - O e-mail nunca volta ao navegador, então ninguém descobre e-mails testando nomes de usuário.
  - O erro é sempre o mesmo genérico: "Usuário ou senha incorretos".
- **Cadastro do programa da Larissa (preparado, não implementado):** `scripts/seed-program.ts <email> <arquivo.json>` valida com o mesmo Zod e grava em `programs`.

## 2. Stack final

| Camada | Escolha | Versão verificada em 30/11 |
|---|---|---|
| Framework | Next.js com App Router e TypeScript strict | 16.4.x |
| Estilo | Tailwind CSS v4 com tokens em CSS vars (`--bg`, `--card`, `--acc`…). Sem kit de UI. | — |
| Auth e dados | Supabase (Postgres, Auth e Storage) com `@supabase/ssr` | ssr 0.12 |
| Estado | Zustand | — |
| Offline | IndexedDB via `idb-keyval`: cópia dos dados e fila de sincronização própria | 6 |
| PWA | Service worker próprio (`public/sw.js`), sem Serwist | — |
| Validação | Zod | — |
| Gráficos | SVG próprio, portado de `lineSVG`, `bodySVG` e `ProgressRing` do legado | — |
| Testes | Vitest para o domínio, Playwright para os fluxos e testes de RLS contra o Supabase | — |
| Qualidade | ESLint, Prettier, `tsc --noEmit` e hook de pre-commit (lefthook) | — |

### Contra-argumentos e riscos
1. **Offline com App Router.**
   - Server Components buscam dados no servidor, e isso quebra sem sinal.
   - Por isso as telas logadas são **client components** que leem do Dexie. O servidor só cuida de sessão, login e do shell da página.
   - É a decisão mais importante do projeto. Sem ela, o offline não funciona.
2. **Next 16 e Serwist.**
   - O Next 16 renomeou `middleware.ts` para `proxy.ts` e usa Turbopack por padrão.
   - O `@serwist/next` historicamente pedia webpack.
   - Na fase 1 valido a combinação. Se não funcionar, o build de produção usa `next build --webpack`. Isso não muda nada para o usuário.
3. **Sem Docker nesta máquina, sem Supabase local.**
   - Migrações vão direto para o projeto na nuvem, pelo `npx supabase` ou pelo conector.
   - Os testes de RLS rodam contra a nuvem com **dois usuários de teste descartáveis** (`rls-a@example.test` e `rls-b@example.test`), criados e apagados pelo próprio teste.
   - Alternativa: instalar o Docker Desktop e ter tudo local. *Ver a pergunta B.*
4. **Supabase Free pausa após ~7 dias sem uso.**
   - Um cron diário da Vercel (o Hobby permite 1 por dia) chama `/api/keepalive`, que faz um `select 1`.
   - Também documento como reativar pelo painel.
5. **iOS e o cronômetro com a tela bloqueada.**
   - O tempo é calculado a partir do horário de término, então continua certo ao desbloquear.
   - Alerta sonoro com a tela bloqueada só com Web Push, que fica para a fase 2.

## 3. Árvore de pastas

```
app_academia/
├─ app/
│  ├─ (auth)/login/page.tsx            # login e "esqueci minha senha"
│  ├─ (auth)/redefinir-senha/page.tsx
│  ├─ (app)/layout.tsx                 # shell: nav, sync, guarda de "sem programa"
│  ├─ (app)/page.tsx                   # Início
│  ├─ (app)/treinos/page.tsx
│  ├─ (app)/treinos/[dia]/page.tsx     # Execução em tela cheia
│  ├─ (app)/progresso/page.tsx
│  ├─ (app)/nutricao/page.tsx
│  ├─ (app)/perfil/page.tsx
│  ├─ (app)/perfil/configuracoes/page.tsx   # inclui importar o legado
│  ├─ auth/callback/route.ts
│  ├─ api/keepalive/route.ts
│  ├─ manifest.ts
│  └─ sw.ts                            # service worker do Serwist
├─ proxy.ts                            # protege rotas e renova a sessão
├─ src/
│  ├─ domain/                          # TypeScript puro, sem React e sem Supabase
│  │  ├─ dates.ts  program/  progress.ts  autoreg.ts  streak.ts
│  │  ├─ makeup.ts  volume.ts  nutrition.ts  prs.ts  weekly-summary.ts
│  │  └─ legacy-import.ts
│  ├─ components/                      # AppHeader, WeeklyCalendar, ProgressRing, WorkoutCard,
│  │                                   # StatCard, FloatingBottomNav, Fab, BottomSheet, RestTimer,
│  │                                   # EmptyState, charts/ (LineChart, BodyMap, Donut, Heatmap)
│  ├─ screens/                         # composição de cada tela
│  ├─ store/                           # Zustand (ui, sessão ativa, cronômetro)
│  ├─ offline/                         # db.ts (Dexie), outbox.ts, sync.ts, conflict.ts
│  ├─ lib/supabase/                    # client.ts, server.ts, admin.ts (só servidor), types.ts (gerado)
│  └─ lib/today.ts                     # "hoje" forçável em dev (?dia=)
├─ supabase/
│  ├─ migrations/                      # SQL versionado
│  └─ seed/guilherme.program.json      # gerado por script, nunca à mão
├─ scripts/
│  ├─ program/guilherme.ts             # porte de build_program.py + enrich.py, com asserts
│  ├─ build-seed.ts                    # gera e valida o JSON do seed
│  ├─ create-users.ts                  # service role, roda só local
│  └─ seed-program.ts                  # <email> <arquivo.json> (Larissa no futuro)
├─ tests/  e2e/  rls/
├─ public/brand/                       # saída da skill de logo
├─ docs/                               # CONTEXTO, PLANO, MARCA, OPERACAO (reativar o Supabase etc.)
└─ legacy/                             # referência, intocado
```

## 4. Schema SQL e RLS

Regras gerais:
- Toda tabela tem `user_id uuid not null references auth.users on delete cascade` e `updated_at timestamptz` (atualizado por trigger).
- As tabelas sincronizadas também têm `deleted_at timestamptz`. É soft delete, para a exclusão também chegar aos outros aparelhos.
- Os IDs são `uuid` **gerados no cliente**, o que permite criar registros offline.

```sql
-- perfil (1:1 com auth.users, criado por trigger no signup administrativo)
create table profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null, username text unique not null check (username ~ '^[a-z0-9._]{3,30}$'),
  avatar_path text, updated_at timestamptz not null default now()
);

-- programa: o JSON imutável do bloco. O usuário só lê; quem grava é o script (service role).
create table programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  data jsonb not null,                 -- PROGRAM validado por Zod
  schema_version int not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index on programs (user_id) where is_active;

-- estado mutável do bloco: data de início, recuperação de treino e checklist pré-bloco
create table program_state (
  program_id uuid primary key references programs on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  start_date date not null,
  makeup jsonb,                        -- { date, dayIndex } | null
  prep jsonb not null default '{}',
  updated_at timestamptz not null default now()
);

create table workout_sessions (
  id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  program_id uuid not null references programs on delete cascade,
  day_index smallint not null check (day_index between 0 and 27),
  checked jsonb not null default '{}', -- { "ua1-1": true, "w0": true, ... } (mesmas chaves do legado)
  weights jsonb not null default '{}', -- { "ua1-1": "55" }
  feel text check (feel in ('easy','right','brutal')),
  notes text, pain boolean not null default false, skip_ack boolean not null default false,
  done_on date, started_at timestamptz, finished_at timestamptz,
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (program_id, day_index)
);

create table daily_logs (
  id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  date date not null, slept_well boolean, protein_hit boolean,
  water_cups smallint check (water_cups between 0 and 30),
  soreness smallint check (soreness between 1 and 10),
  steps int check (steps between 0 and 100000),
  updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (user_id, date)
);

create table meals (                   -- refeição planejada marcada ou alimento extra
  id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  date date not null, slot text,       -- 'cafe'|'almoco'|... (id vindo do programa) ou null se extra
  option_index smallint,               -- 0..2 para refeição planejada
  name text, kcal numeric, p numeric, c numeric, g numeric,   -- preenchidos para extra
  updated_at timestamptz not null default now(), deleted_at timestamptz
);
create unique index on meals (user_id, date, slot) where slot is not null and deleted_at is null;

create table body_weights (id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  date date not null, kg numeric(5,2) not null check (kg between 30 and 250),
  updated_at timestamptz not null default now(), deleted_at timestamptz, unique (user_id, date));

create table prs (id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  key text not null, weight_kg numeric(6,2) not null, reps smallint, date date not null, note text,
  updated_at timestamptz not null default now(), deleted_at timestamptz, unique (user_id, key));

create table wins (id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  date date not null, text text not null check (length(text) <= 280),
  updated_at timestamptz not null default now(), deleted_at timestamptz);

create table checkins (id uuid primary key, user_id uuid not null references auth.users on delete cascade,
  program_id uuid not null references programs on delete cascade, week smallint not null check (week between 0 and 3),
  worked text, off text, adjust text, summary jsonb,   -- resumo em números, sem texto de técnico
  date date not null, updated_at timestamptz not null default now(), deleted_at timestamptz,
  unique (program_id, week));
```

Índices: `(user_id, date)` em `daily_logs`, `meals`, `body_weights`, `wins` e `checkins`, e `(user_id, updated_at)` em todas as tabelas sincronizadas, para o *pull* incremental.

**RLS:** habilitada em todas as tabelas. O padrão abaixo vale para cada tabela sincronizada:
```sql
alter table workout_sessions enable row level security;
create policy "own_select" on workout_sessions for select to authenticated using ((select auth.uid()) = user_id);
create policy "own_insert" on workout_sessions for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own_update" on workout_sessions for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own_delete" on workout_sessions for delete to authenticated using ((select auth.uid()) = user_id);
```

Exceções:
- **`programs`:** só `select` próprio. Não há política de escrita, então só a service role grava.
- **`workout_sessions` e `checkins`:** o `with check` também confere que o `program_id` pertence ao usuário.
- **`profiles`:** `select` e `update` do próprio `id`. Um trigger impede alterar `username`.
- **Storage:** bucket privado `avatars`, com o caminho `{uid}/avatar.jpg`. As políticas comparam `(storage.foldername(name))[1] = auth.uid()::text`.

**Auth:**
- `enable_signup = false`, só e-mail e senha.
- Site URL e redirect URLs para produção, previews (curinga no padrão de URL de preview da Vercel, confirmado na fase 1) e `localhost`.

## 5. Mapeamento legado → novo

| Legado (`app.html`) | Novo |
|---|---|
| `isoOf`, `parseISO`, `addDays`, `diffDays`, `fmt*`, `sunOf`, `pdow`, `num`, `nf`, `short` | `src/domain/dates.ts`, `src/domain/format.ts` |
| `today()` com `?dia=` | `src/lib/today.ts`: `?dia=` só fora de produção |
| `blank`, `load`, `save`, `flush`, `adopt` | `src/offline/` com Dexie, outbox e sync por registro |
| `start`, `idxOf`, `dateOf`, `codeAt`, `weekOf` | `src/domain/program/calendar.ts` |
| `exList`, `setKeys`, `keysOf`, `repsN`, `groupsOf`, `restSec` | `src/domain/program/sessions.ts` |
| `progressOf` | `src/domain/progress.ts` |
| `lastWeight`, `trend` | `src/domain/autoreg.ts`: sugestão −10%/+5% arredondada a 0,5 kg |
| `sessVolume`, `prevVolume` | `src/domain/volume.ts` |
| `doneList`, `missedIn`, `activeIdx` e o `makeup` | `src/domain/makeup.ts`, já com a correção de um por dia |
| `streak` | `src/domain/streak.ts` |
| `mealsOf`, `proteinHit` | `src/domain/nutrition.ts` |
| `prBest`, `autoPR` | `src/domain/prs.ts` (decisão pura) e o toast no componente |
| `coachLine` | **Removido.** Os avisos de séries puladas e dor viram `src/domain/alerts.ts`, com texto neutro. |
| `coachReply` | **Removido.** Entra `src/domain/weekly-summary.ts`, que só gera números. |
| `FloatingBottomNav`, `AppHeader`, `WeeklyCalendar`, `ProgressRing`, `WorkoutCard`, `StatCard`, `ck` | `src/components/*` |
| `lineSVG`, `ghostWave`, `ghostBars`, `bodySVG`, `donut` | `src/components/charts/*` |
| `heroCard`, `ringsFor`, `Inicio` | `screens/Inicio` |
| `Treinos` | `screens/Treinos` |
| `Execucao`, `finishSheet`, `startRest`/`restTick` | `screens/Execucao` e `components/RestTimer` |
| `Progresso`, `bwCard`, `winsCard`, `checkinsHist` | `screens/Progresso` |
| `Nutricao`, `mealSheet` | `screens/Nutricao` |
| `Perfil`, `settingsSheet`, `editProf`, reset em 3 passos | `screens/Perfil` e `/perfil/configuracoes` |
| `fabSheet`, `inputSheet` | `components/Fab` e `components/BottomSheet` |
| avatar em dataURL | upload redimensionado para 192 px no Supabase Storage |
| `build_program.py` + `enrich.py` | `scripts/program/guilherme.ts` com os asserts (≤ 75 min, deload semanal de 50 a 60%, sem dois CNS altos seguidos) |
| `build_app.py` | Deixa de existir: o programa vem do banco |
| `build_docx.js` | Fica em `legacy/`. Vira o item opcional C. |
| `localStorage['treino-gcg-4s-v1']` | `src/domain/legacy-import.ts`: JSON → linhas, com prévia em Configurações |

**Testes de paridade:** os testes do domínio usam o mesmo `program2.json` e cenários das datas da seção 10 do contexto (29/11, 30/11, 03/12, 06/12, 21/12 e 05/01). Eles conferem que o novo calcula o mesmo que o legado para ofensiva, faltas, sugestão de carga, volume e macros.

## 6. Offline-first

Como ficou na fase 6 (difere do plano original: sem Dexie e sem Serwist).

1. **Service worker** (`public/sw.js`, registrado só em produção, depois do login):
   - na instalação baixa as 5 abas, os 28 `/treino/N` e todos os arquivos `/_next/static` que elas usam;
   - páginas: rede primeiro (limite de 4 s), sem rede a última cópia boa *daquela* página; nunca guarda redirecionamento (ex.: para o login);
   - navegação interna (RSC) sem rede devolve o HTML guardado, e o Next faz a navegação completa;
   - `/_next/static`: cache primeiro; ícones e manifest: cópia e atualiza por trás;
   - com internet, o app pede para renovar a cópia das páginas no máximo uma vez por dia.
2. **Conta sem internet** (`src/lib/session/useAccount.ts`): abre com perfil e programa guardados no aparelho (o programa é revalidado pelo schema). Só volta ao login quando o servidor recusa a sessão (erro de autenticação 400–403); sem rede, erro 5xx ou projeto pausado mantêm o app aberto. Mesmo nesse caso a fila do usuário fica guardada e sobe quando ele entrar de novo.
3. **Registros** (`src/store/logs.ts`):
   - a tela abre na hora com a cópia do aparelho; com rede, envia a fila e só depois lê o Supabase;
   - toda edição grava, na hora, a fila (`<uid>:outbox`) e a cópia (`<uid>:logs`): o app pode fechar a qualquer momento;
   - o `updated_at` de cada linha é o da edição, e o gatilho do banco faz "a última escrita vence";
   - recusa definitiva do banco (4xx, menos 401/408/429, ou códigos 22/23) descarta só aquele envio, para não travar a fila; sem rede e 5xx tentam de novo em 8 s;
   - sincroniza ao voltar a rede, ao voltar para o app e a cada 60 s; leitura com erro nunca troca os dados por listas vazias.
4. **Indicador:** "Sem internet · salvo no aparelho", acima da barra, só enquanto há algo sem subir.
5. **Sair da conta** primeiro envia a fila; com algo pendente (sem internet) não sai. Só com a fila vazia apaga o que o app guardou no aparelho. **Zerar programa** apaga a cópia dos registros. Troca de usuário no mesmo aparelho limpa a memória e as cópias do anterior (a fila dele fica separada).
6. **Teste:** `npm run test:offline` (Playwright, build de produção local). Ver docs/OPERACAO.md.

## 7. Fases e critério de pronto

| # | Fase | Pronto quando |
|---|---|---|
| 1 | **Setup e identidade.** Next, lint, CI básico, projeto Supabase Free, projeto Vercel conectado ao repositório e skill de logo até o checkpoint com 3 nomes/direções. | `main` publica na Vercel. Preview por PR funcionando. Você escolheu nome e logo, e o kit está em `public/brand` validado pelos scripts da skill. |
| 2 | **Domínio e testes.** Porte das funções puras e do gerador do programa. | Vitest verde, com paridade nos cenários de data. Asserts do programa passando. Seed gerado e validado pelo Zod. |
| 3 | **Auth, schema e RLS.** | Migrações aplicadas. Guilherme loga por e-mail e por `guicoelhoo`. Cadastro público fechado. Testes de RLS provam que A não lê nem escreve dados de B. "Esqueci minha senha" funciona. Usuário sem programa vê o estado vazio. |
| 4 | **Design system e componentes.** | Tokens e os 10 componentes numa página `/dev/componentes` (fora de produção). Screenshots em 390 px. |
| 5 | **Telas, uma por vez:** Início → Treinos → Execução → Progresso → Nutrição → Perfil. | Para cada tela: mesmo comportamento do legado e screenshot em 390 px antes e depois do `/unslop`. Playwright cobre o fluxo login → iniciar → marcar → finalizar → ver no Progresso. |
| 6 | **Offline e PWA.** | Instalado no iPhone, em modo avião, dá para executar e finalizar o treino. Ao voltar a rede, os dados aparecem no Supabase. Instalável segundo o Chrome (`Page.getInstallabilityErrors`, no `test:offline`): o Lighthouse 12 removeu a categoria PWA. |
| 7 | ~~Importação do legado.~~ **Cancelada em 01/12/2026** a pedido do Guilherme. No lugar entra a bioimpedância (a definir). | — |
| 9 | **Cadastro aberto.** | Criar conta (nome, @usuário, e-mail, senha, aceite de termos e privacidade), confirmação por e-mail em português, Termos e Privacidade (LGPD), "Excluir minha conta". **Feita em 02/12/2026**, com o cadastro ainda **fechado em produção** até a fase 11. |
| 10 | **Primeiro acesso.** | Uma pergunta por tela (sexo, idade, altura, peso, objetivo, nível, dias, tempo); metas de nutrição sugeridas e editáveis; @usuário editável uma vez; Entrar com Google. **Feita em 02/12/2026**: `/bem-vindo`, metas por Mifflin-St Jeor (`src/domain/targets.ts`), respostas em `profiles.onboarding`; botão do Google escondido até configurar (`NEXT_PUBLIC_GOOGLE_LOGIN=1`). |
| 11 | **Montar o treino no app.** | Modelos (Upper/Lower 4x, Inferior/Superior + glúteo, Full body 3x, ABC), editor com biblioteca de exercícios, progressão das 4 semanas gerada e ajustável. Ao terminar: **abrir o cadastro em produção**. **Feita em 02/12/2026**: `src/domain/builder/` (108 exercícios, 4 modelos, progressão, deload 50–60%), `/montar` (modelo → dias → fichas → início numa segunda), `activate_program` só pelo servidor. v1 só para quem não tem programa (o do Guilherme e o da Larissa não são substituídos). |
| 12 | **Nova cara.** | Direção inspirada em FitFolio/BeFit (preto, títulos condensados, métricas em barras, músculo destacado), página pública de apresentação; 2–3 opções para escolher. **Feita em 02/12/2026**, direção "Placar + figura do músculo": preto puro, Barlow Condensed em caixa alta nos títulos (só CSS), `MetricRow` no lugar dos anéis, `MuscleFigure` desenhada pelo grupo do exercício. Página pública em `/conheca`: quem abre `/` sem login cai nela; as outras páginas continuam indo para `/login`. |
| 13 | **Ranking entre amigos.** | Dias treinados (semanal, mensal, geral), participação opcional. **Feita em 03/12/2026**: amizade por pedido pelo @usuário (`friendships`, escrita só pelas funções `send_friend_request`, `respond_friend_request`, `remove_friend`); `profiles.share_ranking` desligado por padrão e recíproco (só vê quem aparece); `friend_ranking` devolve só a contagem de dias com treino concluído. Aba **Amigos** em Progresso (`/progresso?aba=amigos`), só com internet. |
| — | **Treinos em fila (17/12/2026).** | A pedido do Guilherme: faltar não pula treino. `src/domain/schedule.ts` calcula a data de cada treino a partir do que foi feito: feito fica no dia real (`done_on`), pendente vai em ordem para o próximo dia de treino, e o bloco pode passar de 28 dias. O número do dia (`day_index`) continua sendo só a identidade do treino e a semana dele; nada mudou no banco. O Extra só existe na data original. Diferente do legado de propósito, por isso fora do `parity`. |
| 15 | **Na academia (17/12/2026).** | Pacote 1 da pesquisa de apps do segmento. Som no fim do descanso (iOS não vibra em app web) e tela acesa (Wake Lock), com opções no Perfil; anilhas por lado e séries de aproximação (`src/domain/loads.ts`, só cálculo); trocar exercício só no treino do dia (`src/domain/substitutes.ts`): a troca e as cargas do substituto ficam em `workout_sessions.weights` com chaves próprias (`swap:<id>`, `@<chave>#<série>`), sem migração e sem tocar no histórico do original. |
| 16 | **Próximo bloco (17/12/2026).** | `/proximo-bloco`: repetir o treino (trocando exercícios) ou montar outro (`/montar?proximo=1`). `src/domain/nextBlock.ts` tira a carga de partida da última semana forte (não da leve), convertida para a prescrição da semana 1, e grava em `programs.data.startLoads`. A ação `startNextBlock` monta tudo no servidor e usa `activate_program`: o programa antigo fica inativo com os registros dele, visível em Progresso → Blocos anteriores. Sem migração. |
| 17 | **Motivação (17/12/2026).** | `src/domain/recap.ts`: resumo do treino, retrospectiva do bloco e conquistas, tudo calculado dos registros. Totais passam de bloco em `programs.data.history`. Imagem de compartilhar desenhada no aparelho (`src/lib/shareCard.ts`), sem peso corporal nem medidas. Recorde com comemoração (`Celebrate`). Sem migração. |
| 18 | **Evolução (17/12/2026).** | `src/domain/insights.ts`: força estimada (Epley com RPE, sem a semana leve), séries por músculo contra a meta da ficha na semana do bloco e mapa de recuperação (horas por número de séries). Só cálculo, sem migração. |
| 19 | **Exportar (17/12/2026).** | Planilha `.xlsx` com treinos, cargas, peso, medidas, recordes e diário, montada no aparelho (`src/domain/exportData.ts`, `src/lib/xlsx.ts`). Sem migração. |
| 20 | **Visual "Placar" (17/12/2026).** | Menos caixas, uma cor de destaque e letra de placar só no nome do treino e nos números grandes. Amigos virou aba; o Perfil abre pela foto no Início; o + de registrar foi para o cabeçalho de Treinos e Nutrição; Progresso em quatro abas (Treino, Corpo, Nutrição, Histórico). Só tela, sem migração. |
| 21 | **Publicações entre amigos (17/12/2026).** | Amigos em três abas (Publicações, Ranking, Amigos). `posts`, `post_likes` e `post_comments` com RLS: só o dono e amigos aceitos veem, e nada é publicado sozinho. Fotos no bucket privado `posts`, refeitas no aparelho (sem local nem dados do arquivo). Amigos veem a foto de perfil um do outro. Desfazer a amizade apaga as interações. Perfil e Configurações num botão fixo no topo das cinco abas. **Precisa de `db push`.** |
| 22 | **Repetições feitas (17/12/2026).** | Campo "reps" em cada série; em branco = as da ficha. Ficam em `weights` da sessão (`rep:<série>`, como as trocas), sem migração. Entram no volume, na força estimada, no recorde, na carga do próximo bloco e na planilha. A carga sugerida muda a partir de 1 repetição de diferença na média, entre −10% e +5%, sem somar com o ajuste por Fácil/Brutal. |
| 23 | **Backup e aviso de erros (17/12/2026).** | Cópia semanal do banco e das fotos num repositório privado, conferida num banco limpo antes de guardar; recuperação testada no banco local. Tela de erro amigável, página 404 e `app_errors` (sem identificar a pessoa), com aviso diário por issue. Privacidade atualizada. **Precisa de `db push`.** |
| 24 | **Correções da auditoria de segurança (18/12/2026).** | Foto de perfil só na pasta da própria pessoa (antes dava para abrir a de qualquer um). Limite de tentativas de senha por conta e rede, guardado em hash (`login_failures`). Destino depois do login só dentro do site. Limites de tamanho nos campos livres, treino concluído sem data no futuro e aviso de erros gravando no máximo 1 vez por minuto. **Precisa de `db push`.** |
| 26 | **Trocar exercício até o fim do bloco (18/12/2026).** | Na folha "Trocar", as abas "Só hoje" e "Até o fim do bloco (+N)". No bloco, a troca vai para este treino e para os próximos do mesmo tipo que ainda não foram feitos (`swapTargets` e `swapPatches` em `src/domain/substitutes.ts`); treino concluído nunca muda. "Voltar para o original" também vale pelo alcance escolhido. Sem migração: continua em `weights` (`swap:<id>`), então não precisa de `db push`. |
| 27 | **Lembrete de treino (18/12/2026).** | Aviso no celular (Web Push) no horário e nos dias escolhidos em Perfil → Configurações; só sai se a pessoa ainda não treinou no dia. Tabela `push_devices` (um aparelho por linha; endereço só de serviços de aviso conhecidos, contra SSRF), função `save_push_device`, rota `/api/lembretes` (exige `CRON_SECRET`) chamada a cada 10 minutos por `.github/workflows/lembretes.yml` (repositório público: minutos grátis). O lembrete vale por 1 hora a partir do horário, porque o GitHub pode atrasar. No iPhone só funciona com o app na Tela de Início (iOS 16.4+). **Precisa de `db push` e das chaves VAPID na Vercel.** |
| 28 | **Ilustrações dos exercícios (18/12/2026).** | Desenho de cada exercício no treino, na troca, em Treinos, no montador e no próximo bloco; no treino, tocar abre grande, alternando início e fim. Acervo do Everkinetic (CC BY-SA 4.0, crédito na tela e em `public/exercicios/LICENCA.md`), gerado por `scripts/ilustracoes.mts` e ligado em `src/domain/illustrations.ts`. Só entra desenho do mesmo movimento no mesmo aparelho; sem par, continua a figura do músculo. As da ficha atual ficam guardadas para uso sem internet. |
| 29 | **Vídeos dos exercícios (21/12/2026).** | No treino, tocar no exercício abre um vídeo curto em repetição (57 clipes de Goulart no wger.de, CC BY-SA 4.0), com o desenho em outra aba. Gerados por `scripts/videos.mts`. Sem internet, aparece o desenho. A MoveKit foi descartada: a licença não deixa usar as prévias em app publicado. |
| 30 | **Treinar no primeiro dia (21/12/2026).** | Primeiro acesso em 7 telas (eram 13): medidas numa tela só e em branco, dias e tempo juntos, e o treino sugerido já pronto em `/montar`, com ajuste opcional. "Hoje" vem marcado: o bloco abre na segunda da semana, a fila anda a partir de hoje (o servidor grava `program_state.makeup`) e `programs.data.joinedDate` impede que os dias de antes da conta contem como falta. Respostas pela metade ficam no aparelho (`src/domain/firstAccess.ts`) e somem ao terminar ou sair. O primeiro peso usa a data do aparelho, não a UTC. Sem migração. |
| 31 | **Primeiro treino guiado (21/12/2026).** | Até concluir o primeiro treino, a execução abre com três passos (ver o movimento, achar a carga, anotar e marcar). "Achar minha carga" aparece em todo exercício com peso ainda sem histórico: a pessoa testa um peso, diz quantas repetições ainda sairiam e o app calcula o próximo (mesma conta das sugestões, até +25% por teste, sem descer da barra). O esforço aparece também em palavras ("Pare quando ainda sairiam 3 repetições"), com o RPE ao lado. Botão "Ver vídeo" em cada exercício e aviso, ao finalizar, de exercícios sem peso anotado. Regras em `src/domain/firstWorkout.ts`. O primeiro treino é reconhecido pela falta de `startLoads` e de treinos concluídos. Sem migração. |
| 32 | **Primeiros passos no Início (21/12/2026).** | Conta nova vê no Início o que falta: primeiro treino, Brasa na tela inicial, lembrete e um amigo. Some quando tudo foi feito, ao esconder ou 21 dias depois de começar (`src/domain/firstSteps.ts`). Treino, lembrete e amizade vêm do que já está no banco; "instalado" e "escondido" ficam em `program_state.prep`, porque o iPhone separa o app do Safari. No Android a instalação é com um toque (`beforeinstallprompt`, guardado por um script no `<head>`); no iPhone, passo a passo. O mesmo botão está nas Configurações. Sem migração. |
| 33 | **Convite por link (22/12/2026).** | Em Amigos, "Convidar por link" gera `/convite/<código>`: quem aceita vira amigo na hora, sem pedido. Código sorteado (nunca o @), um por pessoa, com 14 dias e 20 amizades de limite; "Trocar link" derruba o antigo, e desfazer uma amizade também. Abrir o link não aceita nada: só o toque ou criar a conta por ele. No cadastro o código vai nos dados da conta e é usado ao confirmar o e-mail, mesmo em outro navegador. Tabela `friend_invites` sem leitura direta; funções `my_invite`, `accept_invite` e `invite_info` (só o servidor). **Precisa de `db push` antes do merge.** |
| 34 | **Entrada mais fácil (22/12/2026).** | "Reenviar e-mail de confirmação" depois do cadastro, no login (senha certa e e-mail por confirmar, que antes dizia "senha incorreta") e no link vencido; um pedido por minuto e sempre a mesma resposta, sem revelar quem tem conta. Falha no envio do cadastro diz o motivo e vira aviso de erro. Entrar com Google: cancelar volta ao login com o convite guardado, escolha da conta e botão que não trava ao voltar. O botão continua escondido até a configuração de `docs/OPERACAO.md`. Sem migração. |
| 35 | **Exercícios em 3D (23/12/2026).** | No treino, tocar no exercício abre o modelo 3D do movimento, com os músculos que trabalham pintados: arrastar gira, dá para pausar e ver devagar, e o corpo segue o sexo respondido no primeiro acesso (quem entrou com ficha de treinador não respondeu e vê o masculino). Vídeo e desenho continuam nas abas ao lado. As miniaturas viraram capas dos modelos. São 101 dos 108 exercícios da biblioteca e mais 3 nomes de ficha, do acervo talktofit-3d-exercises (MIT). O three.js só é baixado ao abrir um movimento; o que já foi aberto funciona sem internet. Os 7 que faltavam vieram na fase 41. `src/domain/models3d.ts`, `src/player3d/`, `scripts/modelos3d.mts` e `scripts/capas3d.mts`. Sem migração. |
| 36 | **Treino mais enxuto (24/12/2026).** | Primeira parte do que saiu do teste de usabilidade com uma pessoa nova. Na execução, só um item fica aberto por vez; ao marcar a última série, o próximo abre sozinho, desde que o peso dela esteja anotado (senão fica aberto, com "Próximo exercício"). "Trocar" e "Anilhas" foram para o menu "…". O esforço vem em palavras e o botão RPE abre a escala com o pedido da ficha destacado; o guia do primeiro treino, que antes escondia a explicação do RPE, ganhou um passo sobre isso. O campo de sono saiu de Treinos e do check-in; o que já foi marcado continua no banco e na planilha. Regras em `src/domain/workoutFlow.ts`. Sem migração. |
| 37 | **Início "só o treino" (24/12/2026).** | Segunda parte do teste de usabilidade. O Início mostra o treino do dia com uma ação principal, a semana e **um único lembrete**, escolhido por regra (`src/domain/homeReminder.ts`): guia do primeiro treino, preparação, check-in de domingo, primeiros passos (um por vez, com "não lembrar mais"), peso entre 7 e 29 dias, bioimpedância entre 30 e 59 (só para quem já mediu) ou o próximo treino. Depois de treinar, o botão principal é publicar a foto, até publicar. Treinos ficou com calendário, treinos da semana e bloco; passos foram para Nutrição; recuperação e dor muscular, para Progresso, que antes do primeiro treino mostra só uma mensagem e um botão. Sem migração. |
| 38 | **"Como fazer" nos aquecimentos (24/12/2026).** | Terceira parte do teste de usabilidade. Cada item de aquecimento, desaquecimento e mobilidade abre uma folha com os passos, onde se sente e o que fazer se doer; 16 movimentos têm o modelo 3D, e os outros ficam só com texto porque o acervo não tem o mesmo movimento. O nome difícil vai para baixo ("Alongamento de glúteo no banco", com "Pombo no banco, 30 s por lado"). As séries leves saem em quilos, pela carga do dia. O movimento é achado pelo texto do item (`src/domain/howTo.ts`), então vale para fichas já salvas; um texto novo sem correspondência só fica sem o botão. Sem migração. |
| 39 | **Tempo do treino e treino incompleto (24/12/2026).** | O relógio começa na primeira marcação; desmarcar tudo zera, e passadas 4 horas ele deixa de contar. Treino começado noutro dia e nunca concluído: sem nenhuma série, volta a zero sozinho; com séries, o Início avisa e a tela do treino oferece **concluir no dia em que foi feito** (sem duração, e o treino de hoje continua livre) ou começar do zero (as cargas ficam). Quem já finalizou no dia errado pode passar para o dia em que começou. "Concluir treino" agora conclui no primeiro toque mesmo faltando séries, dizendo antes quais faltam; antes, o primeiro toque só trocava o texto do botão. Durações de 0 ou de mais de 4 horas, inclusive as já gravadas, não aparecem. Regras em `src/domain/timing.ts`. A coluna `skip_ack` ficou sem uso. Sem migração. |
| 40 | **Treino em dia passado (24/12/2026).** | Em Treinos, tocar num dia que já passou e está sem treino mostra "Registrar treino deste dia" e a lista do que falta. A tela é a do treino, em `/treino/N?em=AAAA-MM-DD`: sem relógio, descanso nem avisos de hoje, com o recorde na data certa. Vale do começo do bloco (ou da entrada da pessoa) até ontem, um treino por dia. Quem sai no meio encontra o treino como "ficou sem concluir" naquele dia. "Desfazer" passou a aparecer em qualquer treino concluído do bloco, para liberar um dia ocupado por engano. Sem internet, o service worker agora mantém os parâmetros do endereço. Regras em `src/domain/schedule.ts` (`canRegisterOn`, `pastOptions`). Sem migração. |
| 41 | **Os 7 exercícios que faltavam em 3D (24/12/2026).** | Abdutora inclinada, flexora em pé, roda abdominal, good morning, rosca com barra W, puxada supinada e rosca alternada ganharam modelo próprio, nos dois corpos: agora os 108 exercícios da biblioteca têm 3D. Não precisou do Blender: `scripts/movimentos3d.mts` posa os corpos do acervo por medidas de treino (inclinação do tronco, onde pisa, onde segura) e desenha os aparelhos; `scripts/corpo3d.mts` tem as contas das articulações. Os nossos ids ficam em `OWN_IDS` (`src/domain/models3d.ts`). Na abdutora inclinada, o tronco vai à frente. Sem migração. |
| 42 | **Corpo dos modelos 3D (25/12/2026).** | Em Perfil → Configurações, "Corpo dos exercícios em 3D" troca entre masculino e feminino. Serve sobretudo a quem entrou com ficha de treinador, que não respondeu o sexo e via sempre o masculino. A escolha fica em `profiles.onboarding.figure`, separada do sexo respondido (que entra na conta das metas), e vale em todos os aparelhos; trocar pede internet. As capas do corpo novo são guardadas para uso offline ao trocar. Sem migração. |
| 43 | **Meta do mês em conjunto e a semana de cada um (25/12/2026).** | Em Amigos → Ranking. Cada um escolhe quantos dias quer treinar no mês (o app sugere pelos dias da ficha, sem o Extra), e as metas se somam entre a pessoa e os amigos que também participam; como as amizades não formam um grupo fechado, dois amigos podem ver totais diferentes. Embaixo, os sete dias da semana de cada um, só com treinou ou não. **Ter meta é participar** (`profiles.month_goal`, vazio no começo): é um aceite à parte do ranking, porque mostra em que dias a pessoa treinou, e vale nos dois sentidos. A função `friend_month` só aceita a data de hoje, com um dia de folga pelo fuso, para ninguém percorrer a história de um amigo. Regras da tela em `src/domain/monthGoal.ts`. **Precisa de `db push` antes do merge**; sem ele, só esta seção mostra erro. |
| 44 | **Comida mais rápida (25/12/2026).** | Em Nutrição, três atalhos tirados do próprio histórico, sem gravar nada novo. **Repetir ontem** (ou o último dia anotado, até 7 dias antes) aparece quando o dia está vazio e dá para desfazer; **De novo**, ao lado de cada refeição do cardápio, registra a opção da última vez; e "Adicionar outro alimento" abre com os alimentos já usados, os mais frequentes dos últimos 60 dias primeiro, com busca pelo nome: um toque adiciona, dois toques somam duas porções. Vale o valor da última vez que o alimento foi anotado, então para corrigir basta anotar de novo com o mesmo nome. Funciona sem internet. Regras em `src/domain/foods.ts`. Junto, a leitura de alimentos, refeições, registros do dia e peso passou a ser em páginas (`src/lib/allRows.ts`): o Supabase corta em 1.000 linhas sem avisar, e os mais novos sumiriam da tela depois de alguns meses. Sem migração. |
| 45 | **Teste sem internet no GitHub (25/12/2026).** | O `npm run test:offline` roda em todo pull request e no `main`, num job próprio do `ci.yml`: Supabase local, build de produção e Chromium de verdade, em dia de treino e em dia de descanso. O teste deixou de depender do usuário fixo (cujo bloco vencia em 27/12): cria um usuário fictício do zero, a partir dos exemplos públicos de `scripts/program`, e apaga no fim. A semana das fichas é girada para o resultado não depender do dia em que roda. Se falhar, a foto da tela fica no resumo da execução. Nada muda no app. |
| 46 | **Importar a própria ficha (27/12/2026).** | A pessoa cola o texto do treino que já tem e o app monta os treinos com os exercícios dela. No primeiro acesso, em "Seu treino está pronto" → "Já tem uma ficha? Importe"; para quem já usa o app, em Treinos e em Próximo bloco → "Importar minha ficha". A leitura (`src/domain/import`) é feita no aparelho, por regras, sem serviço de IA: separa as fichas (letras, dias da semana, Upper/Lower), séries × repetições, pirâmide, descanso, carga e bi-set, e reconhece os nomes na biblioteca. Certeza só quando todas as palavras batem; o parecido aparece marcado para conferir, o desconhecido pede o grupo muscular e fica com o nome da ficha, e as linhas não usadas são listadas. Limites: 6 fichas diferentes, 12 exercícios por ficha, 8 séries; passar deles avisa, não corta. Para caber uma divisão de 5 ou 6 treinos sem usar o Extra (que é bônus e some quando a semana atrasa), entraram os códigos `UC` e `LC`. Quem já tem treino troca a ficha inteira numa segunda-feira, como no próximo bloco: o antigo fica no Progresso, a nutrição continua e a carga de partida vem dos exercícios em comum. A carga escrita na ficha entra como observação. Pirâmides ("12/10/8/6") passaram a contar série por série. Fora desta versão: foto e PDF direto, e trocar só uma das fichas. Sem migração. |
| 8 | **Produção.** | Domínio `*.vercel.app` ativo, cabeçalhos de segurança, cron de keepalive, `docs/OPERACAO.md` (reativar o Supabase, criar usuário, cadastrar programa) e o Guilherme usando. **Feita em 01/12/2026**: CSP sem nonce (páginas estáticas), keepalive diário com `CRON_SECRET`. |

Cada fase vira commits pequenos numa branch, com um PR para a `main`.

## 8. O que preciso de você (na fase 1)

1. **GitHub:** permissão para dar push no `guicoelhoo/app_academia`. Se o `git push` daqui pedir login, você entra pelo navegador uma vez.
2. **Supabase:**
   - criar uma conta gratuita em supabase.com (pode ser com o GitHub);
   - depois, autorizar o conector do Supabase nesta sessão;
   - com isso eu crio o projeto `app-academia` no plano Free, na região São Paulo (`sa-east-1`), e mostro o custo zero antes de confirmar.
3. **Vercel:** importar o repositório no painel (é um clique) ou me autorizar a fazer pelo conector. Também cadastrar as variáveis de ambiente: passo os nomes, e os valores você copia do Supabase.
4. **Senha do Guilherme:**
   - você mesmo define pelo "Esqueci minha senha" depois que eu criar o usuário;
   - eu não vejo nem digito senha.
5. **Escolher o nome e o logo** no checkpoint da skill.

## Perguntas em aberto

- **A. Check-in de domingo:** fica como diário semanal (3 perguntas e resumo em números) ou sai de vez?
- **B. Testes de RLS:** rodo contra o Supabase na nuvem com dois usuários de teste descartáveis, ou você prefere instalar o Docker Desktop para ter um Supabase local?
- **C. Ficha em Word:** o gerador do `.docx` entra no site como um botão "Baixar ficha para imprimir" mais tarde, ou fica só no legado?

## Dados pessoais fora do Git (decidido em 30/11/2026)

O repositório pode ficar público, então nada com dado pessoal entra no Git:

- `docs/CONTEXTO-PROJETO-TREINO.md`, `PROMPT-CLAUDE-CODE-WEB.md` e `legacy/` ficam só na máquina, listados no `.gitignore`.
- O gerador do programa separa as **fichas** (exercícios, séries e descansos, sem dado pessoal, versionadas) do
  **perfil do atleta** (nome, peso, observações), lido de `private/` (fora do Git).
- O seed final com dados do Guilherme é gerado em `private/` e gravado no Supabase pelo script. Testes usam uma
  fixture anonimizada.
- E-mails de usuários só existem no Supabase e em `.env.local`.
