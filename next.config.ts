import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
// Origem do Supabase (dados, login e fotos de perfil com link assinado).
const supabase = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();

// CSP sem nonce: as páginas são estáticas (nonce exigiria renderizar tudo a cada pedido).
// 'unsafe-inline' em script é o que o Next pede nesse modo; 'unsafe-eval' só no dev.
// 'wasm-unsafe-eval' libera só WebAssembly (o OCR da bioimpedância, em /ocr), não eval de JS.
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data: ${supabase}`,
  "font-src 'self'",
  `connect-src 'self' ${supabase}`,
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(supabase.startsWith("https:") ? ["upgrade-insecure-requests"] : []),
].join("; ");

const security = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // Versão no aviso de erros: diz em qual publicação a tela quebrou.
  env: { NEXT_PUBLIC_VERSION: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? "local" },
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      // No dev a CSP atrapalharia o recarregamento; os outros cabeçalhos valem sempre.
      {
        source: "/(.*)",
        headers: isDev ? security.filter((h) => h.key !== "Content-Security-Policy") : security,
      },
      // O service worker nunca fica em cache HTTP: cada deploy é visto na próxima abertura.
      {
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
        ],
      },
    ];
  },
};

export default nextConfig;
