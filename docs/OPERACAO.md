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

Quem não tem programa vê "Seu programa está sendo preparado". O programa anterior fica guardado, inativo.

## Migrações em produção

```bash
npx supabase login                       # uma vez, abre o navegador
npx supabase link --project-ref voennmanemokeylunexk
npx supabase db push                     # aplica o que estiver em supabase/migrations
```

## Supabase Free pausado

Projetos gratuitos pausam depois de cerca de 1 semana sem uso. Para reativar: painel do Supabase →
projeto → **Restore project** (leva alguns minutos; os dados ficam). O cron diário de keepalive (fase 8)
evita isso.
