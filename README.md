# Brasa (app_academia)

Site de treino pessoal: Next.js + Supabase + Vercel, instalável como app (PWA) e com uso offline.

**O que tem:** treino do dia com séries, cargas e cronômetro de descanso; calendário e fichas;
progresso (volume, frequência, recordes, peso); nutrição (macros, refeições, água); composição
corporal por bioimpedância; perfil com foto. Cada pessoa vê só os próprios dados (RLS no Supabase).

## Documentos

- [docs/PLANO.md](docs/PLANO.md): decisões, arquitetura, fases e o modelo offline
- [docs/OPERACAO.md](docs/OPERACAO.md): banco local, usuários e programas, migrações, keepalive,
  segurança, testes offline e o roteiro no iPhone
- [docs/MARCA.md](docs/MARCA.md): marca Brasa
- Dados pessoais (perfis de atletas, planos, PDFs) ficam em `private/`, fora do Git

## Rodar local

```bash
npm install
cp .env.example .env.local     # preencha as chaves do Supabase e o CRON_SECRET
npm run dev                    # http://localhost:3000 (banco de produção)
bash scripts/dev-local.sh      # o mesmo, contra o Supabase local (Docker)
```

## Checagens

```bash
npm run check          # lint + tipos + testes do domínio + formatação
npm run test:rls       # segurança: um usuário não lê nem grava dados do outro (Supabase local)
npm run test:offline   # Chromium sem internet contra o build de produção local (ver OPERACAO)
npm run build
```
