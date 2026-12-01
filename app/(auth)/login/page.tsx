import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Entrar" };

export default function LoginPage() {
  return (
    <AuthCard title="Entrar" lead="Use o e-mail ou o seu usuário.">
      <Suspense>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
