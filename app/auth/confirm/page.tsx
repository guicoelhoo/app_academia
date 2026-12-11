import type { Metadata } from "next";
import { Suspense } from "react";
import { ConfirmLink } from "./ConfirmLink";

export const metadata: Metadata = { title: "Confirmar link", robots: { index: false } };

export default function ConfirmPage() {
  return (
    <Suspense>
      <ConfirmLink />
    </Suspense>
  );
}
