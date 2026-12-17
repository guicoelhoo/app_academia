"use client";
import { ErrorView } from "@/components/ErrorView";

export default function ErrorPage(props: { error: unknown; retry: () => void }) {
  return <ErrorView {...props} />;
}
