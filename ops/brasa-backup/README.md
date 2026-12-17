# brasa-backup

Repositório **privado** que cuida do banco do Brasa. Nunca o torne público: as cópias têm os dados de
todas as contas. O original destes arquivos fica em `ops/brasa-backup`, no repositório do app.

- **Backup semanal** (domingo, 4h17): guarda o banco por 90 dias e as fotos por 28. Antes de guardar,
  abre a cópia num banco limpo e confere as contagens. Se algo falhar, o GitHub manda e-mail.
- **Aviso de erros** (todo dia, 7h43): se o app registrou erro novo, abre uma issue aqui.

## Segredos (Settings → Secrets and variables → Actions)

| Nome                  | Onde achar no painel do Supabase                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------ |
| `DB_URL`              | Botão **Connect** → **Session pooler** → copie a linha como está, com `[YOUR-PASSWORD]`                      |
| `DB_PASSWORD`         | A senha do banco. Se não souber: Project Settings → Database → **Reset database password** (não afeta o app) |
| `SUPABASE_SECRET_KEY` | Project Settings → API Keys → chave secreta (`sb_secret_…`)                                                  |

## Baixar uma cópia

Aba **Actions** → Backup semanal → abra uma execução → **Artifacts** → `banco` e `fotos`.

## Recuperar

Sempre num projeto Supabase **novo**; o script recusa um que já tenha usuários.

1. Crie o projeto e, na pasta do app, aplique as tabelas: `npx supabase link --project-ref <novo>` e
   `npx supabase db push --remote`.
2. Extraia os dois arquivos em `copia/banco` e `copia/fotos`.
3. Com o Docker aberto, no Git Bash, com `DB_URL`, `DB_PASSWORD`, `SUPABASE_URL` e
   `SUPABASE_SECRET_KEY` do projeto novo: `bash restaurar.sh copia`
4. Troque as chaves do Supabase na Vercel pelas do projeto novo e publique de novo.

As senhas das contas voltam iguais. Quem estava logado precisa entrar de novo.
