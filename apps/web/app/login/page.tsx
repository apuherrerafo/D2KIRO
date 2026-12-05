import type { Metadata } from "next";
import { isLoginFailure, LoginPanel } from "@/features/auth/LoginPanel";
import { PublicFormShell } from "@/features/public-content/PublicFormShell";

interface LoginPageProps {
  searchParams: Promise<{ error?: string | string[] }>;
}

function singleParam(value: string | string[] | undefined): string | null {
  if (typeof value === "string") return value;
  return null;
}

export const metadata: Metadata = { title: "Entrar · ggcopilot", robots: { index: false } };

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return (
    <PublicFormShell><main className="ap-main ap-main--center pc-form" data-testid="login-page">
      <LoginPanel failed={isLoginFailure(singleParam(params.error))} />
    </main></PublicFormShell>
  );
}
