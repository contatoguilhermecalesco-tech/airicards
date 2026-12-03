import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { SHOP_ASSET_OVERRIDES } from "@/lib/shop-asset-overrides";
import { getBundleShareFn } from "@/lib/bundle-share.functions";

// Absolute base used to build og:image URLs so WhatsApp / social scrapers
// can fetch the preview image without JS.
const PUBLIC_BASE = "https://airicards.lovable.app";

// Imagem geral do airi, usada só quando o bundle não tem capa nenhuma —
// nunca a capa de OUTRO bundle.
const DEFAULT_SHARE_IMAGE =
  "https://storage.googleapis.com/gpt-engineer-file-uploads/fSE9nIncamQ6thBvnCyu3ZzOV1N2/social-images/social-1784155934586-72e471ee-7eec-482a-853f-99c18d7552c9.webp";

// Textos curados, usados quando o banco não responde.
const BUNDLE_META: Record<string, { title: string; description: string }> = {
  "bundle.florescer_celestial": {
    title: "airi — Florescer Celestial",
    description:
      "Bundle exclusivo com aura, moldura, capa, overlay de sakura, véu e companheiro Kitsune. Confira na loja airi.",
  },
  "bundle.monarca_sombras": {
    title: "airi — Monarca das Sombras",
    description:
      "Bundle mítico com aura sombria, coroa do soberano, portal do monarca, exército de sombras, manto e Igris, o Cavaleiro-Sombra. Confira na loja airi.",
  },
  "bundle.eclipse_carmesim": {
    title: "airi — Véu do Crepúsculo",
    description:
      "Bundle mítico com aura do véu carmesim, coroa do crepúsculo, catedral do eclipse, rosas do crepúsculo, véu rubro, Corvo do Crepúsculo e itens de streak, selo, título, vitória e skin de mesa. Confira na loja airi.",
  },
  "bundle.nevoa_espiritual": {
    title: "airi — Névoa Espiritual",
    description:
      "Bundle mítico com aura da névoa, coroa da névoa, santuário espiritual, pétalas espectrais, véu espectral, Lobo Espectral da Névoa e itens de streak, selo, título, vitória e o Altar da Névoa. Confira na loja airi.",
  },
  "bundle.piscina_infinita": {
    title: "airi — Piscina Infinita",
    description:
      "Bundle épico de verão com aura azul-piscina, coroa dourada de piscina, mesa da piscina infinita e chama tropical. Confira na loja airi.",
  },
};

function toAbsolute(url: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  return `${PUBLIC_BASE}${url.startsWith("/") ? "" : "/"}${url}`;
}

// Short share link for bundles: /b/<bundleId>
// Renders proper OG meta (splash art) then redirects to /shop?b=<id> on mount.
// A capa segue a mesma prioridade da Loja: capa do Admin > Vitrine >
// arte do código (SHOP_ASSET_OVERRIDES) > imagem geral do airi.
export const Route = createFileRoute("/b/$id")({
  component: BundleShareRedirect,
  loader: async ({ params }) => {
    try {
      return { share: await getBundleShareFn({ data: { id: params.id } }) };
    } catch {
      return { share: null };
    }
  },
  head: ({ params, loaderData }) => {
    const id = params.id;
    const share = loaderData?.share ?? null;
    const curated = BUNDLE_META[id];
    const title = share?.name
      ? `airi — ${share.name}`
      : (curated?.title ?? "airi — Bundle exclusivo");
    const description =
      share?.description?.trim() ||
      curated?.description ||
      "Confira este bundle exclusivo da loja airi.";
    const override = SHOP_ASSET_OVERRIDES[id];
    const splash =
      share?.splashUrl ?? share?.slotSplashUrl ?? override?.splash ?? override?.art ?? null;
    const image = splash ? toAbsolute(splash) : DEFAULT_SHARE_IMAGE;
    const tags: Array<Record<string, string>> = [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { property: "og:url", content: `${PUBLIC_BASE}/b/${encodeURIComponent(id)}` },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "robots", content: "noindex" },
      { property: "og:image", content: image },
      { property: "og:image:secure_url", content: image },
      { property: "og:image:alt", content: title },
      { name: "twitter:image", content: image },
    ];
    return { meta: tags };
  },
});

function BundleShareRedirect() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  useEffect(() => {
    navigate({ to: "/shop", search: { b: id }, replace: true });
  }, [id, navigate]);
  return (
    <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
      <p className="text-sm text-muted-foreground">Abrindo bundle…</p>
    </div>
  );
}
