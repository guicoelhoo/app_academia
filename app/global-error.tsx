"use client";
// Último recurso: quando quebra até o layout principal. Substitui a página inteira, por isso traz o
// próprio <html>, o CSS e o tema.
import { ErrorView } from "@/components/ErrorView";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

export default function GlobalError(props: { error: unknown; retry: () => void }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <title>Brasa</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="font-sans">
        <ErrorView {...props} />
      </body>
    </html>
  );
}
