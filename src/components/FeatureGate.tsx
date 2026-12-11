// Mostra a tela "desativado" quando o Admin desligou a função (Admin → Recursos do app).
import { Link } from "@tanstack/react-router";
import { Power } from "lucide-react";
import type { ReactNode } from "react";

import { useFeatureEnabled, type FeatureKey } from "@/lib/app-settings";

export function FeatureGate({ feature, title, body, children }: {
  feature: FeatureKey;
  title: string;
  body: string;
  children: ReactNode;
}) {
  const on = useFeatureEnabled(feature);
  if (on) return <>{children}</>;
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col items-center justify-center px-6 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-white/[0.05] text-white/50 ring-1 ring-white/10">
        <Power className="h-6 w-6" />
      </span>
      <h1 className="mt-4 text-xl font-semibold text-foreground">{title}</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">{body}</p>
      <Link to="/" className="mt-5 rounded-full bg-primary/15 px-4 py-2 text-sm font-semibold text-primary hover:bg-primary/25">
        Voltar ao início
      </Link>
    </main>
  );
}
