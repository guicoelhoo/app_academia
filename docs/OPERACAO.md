# Operação

## Supabase local (desenvolvimento e testes de segurança)

Precisa do Docker Desktop aberto.

```bash
npx supabase start          # sobe o banco local (a 1ª vez baixa as imagens)
npx supabase db reset       # recria o banco e aplica supabase/migrations
npm run test:rls            # testes de RLS: um usuário não lê nem escreve dados do outro
npx supabase stop           # desliga
```

Painel local: http://127.0.0.1:54323 · e-mails enviados (recuperar senha): http://127.0.0.1:54324

Para rodar o site apontando para o banco local, sem mexer no `.env.local`:

```bash
eval "$(npx supabase status -o env | grep -E '^(API_URL|PUBLISHABLE_KEY|SECRET_KEY)=')"
NEXT_PUBLIC_SUPABASE_URL=$API_URL NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$PUBLISHABLE_KEY SUPABASE_SECRET_KEY=$SECRET_KEY npm run dev
```

### Usuário de teste (só no banco local)

Existe apenas no Supabase do Docker, nunca em produção. Tem o programa de exemplo (atleta anonimizado).

| Campo | Valor |
|---|---|
| Endereço | http://localhost:3000 (suba com `bash scripts/dev-local.sh`) |
| Usuário | `atleta_teste` (ou `teste@example.test`) |
| Senha | `teste-local-123` |

Use `?dia=AAAA-MM-DD` para simular outra data (ex.: `/?dia=2026-12-06` para o domingo de check-in);
`?dia=hoje` volta ao dia real. Se o banco local for recriado (`npx supabase db reset`), o usuário some:
recrie com `npm run user:create -- --local teste@example.test atleta_teste "Atleta Teste"` e
`npm run program:seed -- --local atleta_teste private/programs/exemplo.json`; depois defina a senha em
"Esqueci minha senha" e abra o link no Mailpit local (http://127.0.0.1:54324).

## Modo offline (service worker)

O service worker só roda no build de produção. Para testar no computador:

```bash
bash scripts/prod-local.sh 3100   # build + next start em http://localhost:3100, banco local
npm run test:offline              # outro terminal: Chromium do Playwright, sem internet de verdade
npm run test:offline -- descanso  # o mesmo, num dia sem treino
```

O teste cria um usuário fictício no banco local (e apaga no fim), espera o app guardar as páginas, corta a internet, navega
pelas abas, marca série, anota carga, finaliza o treino, reabre sem internet e confere que tudo
sobe quando a rede volta. O navegador embutido do app Claude não registra service workers.

### Roteiro no iPhone (produção)

1. Safari → abra o site → Compartilhar → **Adicionar à Tela de Início**.
2. Abra pelo ícone, entre na conta e passe pelas 5 abas (espere uns 10 s na primeira vez).
3. Feche o app, ligue o **modo avião** e abra de novo pelo ícone.
4. Início → Começar treino → marque séries, anote cargas → Finalizar → Concluir.
   Deve aparecer "Sem internet · salvo no aparelho".
5. Feche e reabra ainda em modo avião: o treino continua concluído.
6. Desligue o modo avião e abra o app: o aviso some. No Supabase (Table Editor →
   `workout_sessions`) o treino aparece com `done_on` de hoje.

## Cadastro aberto (fase 9)

O código do cadastro já existe (`/cadastro`, `/termos`, `/privacidade`, "Excluir minha conta"), mas em
**produção o cadastro continua fechado** até o editor de treino (fase 11): quem se cadastrasse cairia num
app sem programa. No banco local ele está aberto, com confirmação por e-mail (Mailpit).

Para abrir em produção (ao fim da fase 11):

1. `npx supabase db push --remote` (aplica `20261202130000_signup.sql`, se ainda não foi).
2. Painel do Supabase → **Authentication → Emails → Templates**: em **Confirm signup** e **Reset
   password**, copie assunto e HTML de `supabase/templates/confirmacao.html` e `recuperar-senha.html`
   (assuntos no `supabase/config.jsonc`).
   **Ao mudar esses arquivos, cole de novo no painel:** o deploy não atualiza os e-mails. Os links vão
   para `/auth/confirm`, que funciona em qualquer navegador e só gasta o link no toque em Continuar
   (o link padrão do Supabase só abre no navegador que fez o pedido).
3. **Authentication → Sign In / Providers → Email**: ligue **Confirm email**.
4. **Authentication → Sign In / Providers**: ligue **Allow new users to sign up**.
5. **URL Configuration**: o Site URL e o redirect `https://<site>/auth/callback` já estão cadastrados.

### Primeiro acesso e Entrar com Google (fase 10)

Quem entra sem ter feito o primeiro acesso (`profiles.onboarded_at` vazio) vai para `/bem-vindo`.
Contas antigas foram marcadas como feitas na migração `20261202140000_onboarding.sql`.

O botão "Continuar com Google" só aparece com `NEXT_PUBLIC_GOOGLE_LOGIN=1`. Ligue nesta ordem (a
variável por último: antes disso o botão levaria a uma página de erro):

1. **Endereço de retorno.** Painel do Supabase → **Authentication → Sign In / Providers → Google** →
   copie o **Callback URL** (termina em `/auth/v1/callback`). Deixe a página aberta.
2. **Google Auth Platform** ([console.cloud.google.com/auth](https://console.cloud.google.com/auth/overview))
   → use um projeto só para isto (um projeto vazio que já exista serve; criar um novo pode pedir para
   ligar uma conta de cobrança, e o login não precisa disso) e preencha:
   - **Branding**: nome Brasa, e-mail de suporte (pode aparecer para quem entra), página inicial
     `https://<site>/conheca`, privacidade `https://<site>/privacidade` e termos `https://<site>/termos`.
   - Não envie logo por enquanto: pode exigir a verificação da marca pelo Google.
   - **Audience**: **External** e depois **Publish app**.
   - **Data Access**: só `openid`, `userinfo.email` e `userinfo.profile`. Nada além disso: outros
     pedem verificação demorada.
   - **Clients** → **Create client** → **Web application** → em **Authorized redirect URIs**, cole o
     endereço do passo 1; em **Authorized JavaScript origins**, `https://<site>`.
3. Cole o **Client ID** e o **Client Secret** na página do Supabase do passo 1, ligue e salve. O
   segredo não vai para o repositório nem para conversas.
4. Vercel → **Settings → Environment Variables** → `NEXT_PUBLIC_GOOGLE_LOGIN` = `1` (Production) →
   **Redeploy**. A variável só vale a partir da publicação seguinte. O Redeploy pode pedir um código
   enviado por e-mail; um merge na `main` também publica e já leva a variável. Teste no site de
   produção, não numa prévia, e também no app instalado no iPhone.

Quem entra pelo Google ganha um @usuário gerado e escolhe o dele (uma vez) no primeiro acesso, onde
também aceita os termos. Uma conta Google com o mesmo e-mail de uma conta existente entra nela; com
outro e-mail, nasce uma conta nova e vazia. A tela do Google pode mostrar o endereço `supabase.co` em
vez de "Brasa" até a marca ser verificada por eles.

### E-mails de confirmação e de senha

O envio padrão do Supabase é só para teste: **manda apenas para e-mails da equipe do projeto**
(os outros falham com `email_address_not_authorized`) e no máximo **2 por hora**
([documentação](https://supabase.com/docs/guides/auth/auth-smtp)). Para o cadastro por e-mail
funcionar com qualquer pessoa, ligue um SMTP próprio em **Authentication → Emails → SMTP Settings** e
depois ajuste o limite em **Authentication → Rate Limits**. Falha de envio no cadastro vira aviso de
erro (`app_errors`, origem `servidor`).

Se o `npx supabase start` falhar pedindo uma imagem que não existe (ex.: `postgrest:v17.1`), é porque
a CLI copia as versões do projeto de produção ligado (`supabase/.temp/*-version`). Renomeie o arquivo
da versão problemática (ex.: `rest-version`) e suba de novo.

## Usuários e programas

O cadastro pelo site é fechado. Usuários são criados por script, com a chave secreta do `.env.local`
(produção) ou com `--local` (banco do Docker):

```bash
# 1. cria o usuário (sem senha)
npm run user:create -- <email> <usuario> "<Nome completo>"
# 2. a pessoa define a senha em: site → Esqueci minha senha → digita o usuário

# gera o programa a partir do perfil (private/, fora do Git) e cadastra como ativo
npm run program:build -- private/athletes/<nome>.json private/programs/<nome>.json
npm run program:seed -- <usuario> private/programs/<nome>.json
```

Plano escrito por treinador (ex.: PDF): transcreva as fichas num arquivo privado que gere
`private/athletes/<nome>/base.json` e rode com `--fiel` (tempo da sessão, deload e alta demanda
seguida viram aviso em vez de erro; a duração informada pelo treinador vai em `plannedMinutes`):

```bash
npx tsx private/athletes/larissa/base.mts
npm run program:build -- private/athletes/larissa/perfil.json private/programs/larissa.json private/athletes/larissa/base.json --fiel
npm run program:seed -- maninja private/programs/larissa.json
```

Quem não tem programa vê "Seu programa está sendo preparado". O programa anterior fica guardado, inativo.

## Migrações em produção

```bash
npx supabase login                       # uma vez, abre o navegador
npx supabase link --project-ref voennmanemokeylunexk
npx supabase db push --remote            # aplica o que estiver em supabase/migrations (o padrão do CLI é o banco local)
```

## Backup e aviso de erros

O plano grátis do Supabase não faz backup. Quem faz é o repositório **privado** `brasa-backup`, porque
este aqui é público e os arquivos das Actions seriam públicos também. O conteúdo dele está em
`ops/brasa-backup` (o README explica segredos, como baixar e como recuperar); ao mudar aqui, copie para lá.

- **Backup:** todo domingo, banco (com as contas) e fotos. Cada cópia é aberta num banco limpo antes de
  ser guardada. Falhou, o GitHub manda e-mail.
- **Erros:** telas que quebram, promessas sem tratamento, erros do servidor e gravações recusadas pelo
  banco vão para `app_errors` (função `report_error`), sem dizer de quem. Todo dia, erro novo vira
  issue no `brasa-backup`. Só no build de produção.
- **Testar a recuperação no banco local** (apaga o banco local): `backup.sh`, `npx supabase db reset`,
  `restaurar.sh`, com `DB_URL=postgresql://postgres@host.docker.internal:54322/postgres`,
  `DB_PASSWORD=postgres`, `PGSSLMODE=disable` e as chaves locais. Feito em 17/12/2026: voltou idêntico.

## Lembrete de treino

O aparelho se cadastra em `push_devices` (Perfil → Configurações → Lembrete de treino). A cada 10 minutos o
GitHub chama `/api/lembretes` (`.github/workflows/lembretes.yml`), e o servidor envia a quem está na janela de
1 hora a partir do horário e ainda não treinou no dia.

Configuração, uma vez:

1. Vercel → Settings → Environment Variables, nos três ambientes: `NEXT_PUBLIC_VAPID_PUBLIC_KEY` e
   `VAPID_PRIVATE_KEY` (o par está em `private/vapid-producao.txt`, fora do Git; para gerar outro:
   `npx web-push generate-vapid-keys`). A pública vai para o navegador; a privada nunca sai do servidor. Publique
   de novo depois de cadastrar.
2. GitHub → app_academia → Settings → Secrets and variables → Actions: `CRON_SECRET`, com o **mesmo valor** do
   `CRON_SECRET` da Vercel. Sem ele o agendamento não faz nada (e não dá erro).
3. `npx supabase db push --remote`.

Conferir: Actions → Lembretes de treino → Run workflow. A resposta traz `checked`, `sent`, `skipped`, `removed`
e `failed`. Trocar as chaves VAPID invalida os aparelhos já cadastrados: cada pessoa desliga e liga de novo.
O GitHub desativa agendamentos de repositório público sem nenhuma atividade por 60 dias; um commit reativa.

## Supabase Free pausado

Projetos gratuitos pausam depois de cerca de 1 semana sem uso. Para reativar: painel do Supabase →
projeto → **Restore project** (leva alguns minutos; os dados ficam).

O cron diário da Vercel evita a pausa: todo dia às 9h (UTC) ele chama `/api/keepalive`
(`vercel.json`), que faz uma leitura mínima no banco. A rota só responde com o cabeçalho
`Authorization: Bearer <CRON_SECRET>`; a Vercel envia esse cabeçalho sozinha quando a variável
`CRON_SECRET` existe no projeto (Settings → Environment Variables, ambiente Production).
Para conferir: Vercel → projeto → **Settings → Cron Jobs** mostra a última execução.

## Segurança (cabeçalhos)

Definidos em `next.config.ts` para todas as páginas: CSP (só em produção), `X-Frame-Options: DENY`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` e HSTS.

- A CSP libera scripts e estilos inline (páginas estáticas, sem nonce) e conexões e imagens só do
  próprio site e do Supabase. Um serviço externo novo (ex.: analytics) precisa entrar na CSP.
- `npm run test:offline` falha se o navegador registrar qualquer violação da CSP.
