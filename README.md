# Brasa (app_academia)

Site de treino pessoal: Next.js + Supabase + Vercel, instalável como PWA e com uso offline.

- Contexto e regras do programa: [docs/CONTEXTO-PROJETO-TREINO.md](docs/CONTEXTO-PROJETO-TREINO.md)
- Plano e fases: [docs/PLANO.md](docs/PLANO.md)
- App antigo (referência): [legacy/](legacy/)

## Rodar local

```bash
npm install
cp .env.example .env.local   # preencha as chaves do Supabase
npm run dev                  # http://localhost:3000
```

## Checagens

```bash
npm run check   # lint + tipos + testes + formatação
```
