import type { Metadata, Viewport } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import { INSTALL_SCRIPT } from "@/lib/installScript";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

// Servidas pelo próprio app (CSP e offline). Texto em Barlow; nome do treino e números grandes
// (.display) na versão condensada da mesma família.
const text = Barlow({
  variable: "--font-barlow-text",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});
const barlow = Barlow_Condensed({
  variable: "--font-barlow",
  subsets: ["latin"],
  weight: ["600"],
});

export const metadata: Metadata = {
  title: { default: "Brasa", template: "%s · Brasa" },
  description: "Treinos, cargas e nutrição.",
  applicationName: "Brasa",
  appleWebApp: { capable: true, title: "Brasa", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  viewportFit: "cover",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // data-theme é aplicado pelo script antes da hidratação, por isso o aviso fica suprimido.
    <html
      lang="pt-BR"
      className={`${text.variable} ${barlow.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: `${THEME_SCRIPT};${INSTALL_SCRIPT}` }} />
      </head>
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
