import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { SignUpForm } from "./SignUpForm";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignUpPage() {
  return (
    <AuthCard title="Criar conta" lead="Treinos, cargas, nutrição e progresso num lugar só.">
      <Suspense>
        <SignUpForm />
      </Suspense>
    </AuthCard>
  );
}
