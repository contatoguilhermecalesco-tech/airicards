// Coração da lista de desejos — fica salvo na carteira (vale em qualquer aparelho).
import { Heart } from "lucide-react";
import { toggleWishlist, useWallet } from "@/lib/wallet-store";

export function WishlistButton({
  itemId,
  className = "",
  size = "sm",
}: {
  itemId: string;
  className?: string;
  size?: "sm" | "md";
}) {
  const wallet = useWallet();
  const on = wallet.wishlist.includes(itemId);
  const dim = size === "md" ? "h-10 w-10" : "h-8 w-8";
  const icon = size === "md" ? "h-[18px] w-[18px]" : "h-4 w-4";
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        void toggleWishlist(itemId);
      }}
      aria-pressed={on}
      aria-label={on ? "Tirar da lista de desejos" : "Adicionar à lista de desejos"}
      title={on ? "Na sua lista de desejos" : "Adicionar à lista de desejos"}
      className={`grid ${dim} shrink-0 place-items-center rounded-full border transition active:scale-90 ${
        on
          ? "border-rose-400/50 bg-rose-500/20 text-rose-300"
          : "border-white/15 bg-black/30 text-white/70 hover:text-rose-200"
      } ${className}`}
    >
      <Heart className={icon} strokeWidth={2.5} fill={on ? "currentColor" : "none"} />
    </button>
  );
}
