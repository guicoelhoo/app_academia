import { defineConfig } from "vitest/config";

// Testes de RLS contra o Supabase local (Docker). Rode `npx supabase start` antes.
export default defineConfig({
  test: {
    include: ["tests/rls/**/*.test.ts"],
    environment: "node",
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
