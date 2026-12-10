import { createFileRoute, Link } from "@tanstack/react-router";
import { useWallet } from "@/lib/wallet-store";
import { PowerupShelf } from "@/components/PowerupShelf";
import { ChevronLeft } from "lucide-react";

export const Route = createFileRoute("/inventory")({
  component: InventoryPage,
});

function InventoryPage() {
  const wallet = useWallet();

  return (
    <main className="relative mx-auto min-h-screen max-w-md px-5 pb-24 pt-8 sm:max-w-xl">
      <header>
        <Link
          to="/"
          className="group inline-flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Voltar
        </Link>
        <h1 className="mt-4 text-[28px] font-semibold tracking-tight text-foreground">Power-ups</h1>
        <p className="mt-1 text-[13.5px] text-muted-foreground">
          Seus itens de vantagem: veja o que está ligado e use com um toque.
        </p>
      </header>

      <div className="mt-8">
        <PowerupShelf wallet={wallet} />
      </div>
    </main>
  );
}
