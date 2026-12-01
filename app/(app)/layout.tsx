import { AppShell } from "./AppShell";

// A área logada é montada no navegador a partir dos dados do aparelho (offline-first),
// então não há o que pré-renderizar no servidor: a validação de navegação instantânea fica desligada.
export const instant = false;

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <AppShell>{children}</AppShell>;
}
