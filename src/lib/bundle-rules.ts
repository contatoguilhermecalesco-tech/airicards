// Régua oficial de bundles do airi (hierarquia estilo Riot).
// Cada raridade tem um MÍNIMO de slots e de itens, e uma faixa de preço.
// Itens a mais são bônus; quando o bundle já sustenta uma raridade maior,
// o editor sugere subir.
// Variações de cor (chromas) podem acompanhar o item base e não contam na régua.
import type { ShopItem } from "@/lib/shop";

export type BundleTier = "rare" | "epic" | "legendary" | "mythic";

export const BUNDLE_TIERS: BundleTier[] = ["rare", "epic", "legendary", "mythic"];

type SlotReq = { label: string; slots: string[] };

export type BundleRule = {
  label: string;
  /** quantidade mínima de itens */
  count: number;
  min: number;
  max: number;
  concept: string;
  reqs: SlotReq[];
};

const NAMEPLATE: SlotReq = { label: "Adereço de avatar", slots: ["nameplate"] };
const AURA: SlotReq = { label: "Aura de avatar", slots: ["decoration"] };
const TITLE: SlotReq = { label: "Título de perfil", slots: ["title"] };
const OVERLAY: SlotReq = { label: "Efeito de capa", slots: ["overlay"] };
const SEAL: SlotReq = { label: "Selo de duelo", slots: ["enemy_seal"] };
const TABLE: SlotReq = { label: "Mesa de revisão", slots: ["table"] };
const CARD: SlotReq = { label: "Cartão de jogador", slots: ["player_card"] };
const FRAME_OR_CHARM: SlotReq = { label: "Moldura de deck ou pingente", slots: ["deck_frame", "charm"] };

export const BUNDLE_RULES: Record<BundleTier, BundleRule> = {
  rare: {
    label: "Raro",
    count: 3,
    min: 350,
    max: 450,
    concept: "Entrada: foto e identidade básica do perfil.",
    reqs: [NAMEPLATE, AURA, TITLE],
  },
  epic: {
    label: "Épico",
    count: 5,
    min: 550,
    max: 680,
    concept: "Padrão ouro: perfil + presença nos duelos.",
    reqs: [NAMEPLATE, AURA, OVERLAY, SEAL, TITLE],
  },
  legendary: {
    label: "Lendário",
    count: 6,
    min: 720,
    max: 820,
    concept: "Leva o tema para dentro da sessão de estudos.",
    reqs: [NAMEPLATE, AURA, OVERLAY, SEAL, TITLE, TABLE],
  },
  mythic: {
    label: "Mítico",
    count: 8,
    min: 880,
    max: 980,
    concept: "Reformulação completa de tudo o que dá para equipar.",
    reqs: [NAMEPLATE, AURA, TABLE, OVERLAY, SEAL, TITLE, CARD, FRAME_OR_CHARM],
  },
};

export const SLOT_LABELS: Record<string, string> = {
  nameplate: "Adereço",
  decoration: "Aura",
  title: "Título",
  overlay: "Efeito de capa",
  enemy_seal: "Selo de duelo",
  table: "Mesa",
  player_card: "Cartão de jogador",
  deck_frame: "Moldura de deck",
  charm: "Pingente",
  sound: "Som",
  emote: "Emote da Airi",
  profile_frame: "Moldura do perfil",
  name_style: "Estilo do nome",
};

export function isBundleTier(v: unknown): v is BundleTier {
  return typeof v === "string" && (BUNDLE_TIERS as string[]).includes(v);
}

export function slotOfItem(item: Pick<ShopItem, "kind" | "payload">): string | null {
  if (item.kind !== "cosmetic") return null;
  return typeof item.payload?.slot === "string" ? item.payload.slot : null;
}

export function isChromaItem(item: Pick<ShopItem, "payload">): boolean {
  return typeof item.payload?.chroma_of === "string" && item.payload.chroma_of !== "";
}

export type RuleCheck = { label: string; ok: boolean; detail?: string; bonus?: boolean };

/** Sugestão de subir a raridade quando o bundle já tem conteúdo para isso. */
export type TierUpgrade = {
  tier: BundleTier;
  /** true = já cumpre o mínimo da raridade maior */
  ready: boolean;
  /** o que falta para virar essa raridade (quando ainda não está pronto) */
  missing: string[];
};

export type BundleCheck = {
  ok: boolean;
  /** Linhas do checklist (composição, quantidade, preço). */
  checks: RuleCheck[];
  /** Frases curtas do que falta corrigir. */
  problems: string[];
  /** Ids com problema (variação de cor sem o item base). */
  offenders: Set<string>;
  /** Itens além do mínimo: contam como bônus, nunca como problema. */
  extras: number;
  chromas: number;
  upgrade: TierUpgrade | null;
  /** O preço está dentro da faixa da raridade. */
  priceOk: boolean;
  /** Única pendência é o preço fora da faixa (pode salvar com confirmação). */
  onlyPrice: boolean;
};

function missingReqs(tier: BundleTier, slots: Set<string>): string[] {
  return BUNDLE_RULES[tier].reqs.filter((r) => !r.slots.some((x) => slots.has(x))).map((r) => r.label);
}

/**
 * Raridade maior que o conteúdo já sustenta. Prefere a mais alta que já
 * cumpre o mínimo; senão, a maior cujo tamanho o bundle já alcançou,
 * dizendo o que falta.
 */
function suggestUpgrade(tier: BundleTier, counted: ShopItem[]): TierUpgrade | null {
  const slots = new Set(counted.map(slotOfItem).filter((x): x is string => Boolean(x)));
  const above = BUNDLE_TIERS.slice(BUNDLE_TIERS.indexOf(tier) + 1).reverse();
  for (const t of above) {
    if (counted.length >= BUNDLE_RULES[t].count && missingReqs(t, slots).length === 0) {
      return { tier: t, ready: true, missing: [] };
    }
  }
  for (const t of above) {
    if (counted.length >= BUNDLE_RULES[t].count) return { tier: t, ready: false, missing: missingReqs(t, slots) };
  }
  return null;
}

/**
 * Confere um bundle contra a régua. A régua é um MÍNIMO: cada raridade exige
 * certos tipos de item e uma quantidade mínima. Itens a mais (repetidos ou de
 * outros tipos) são bônus e nunca bloqueiam.
 * `items` são os itens resolvidos (existentes); `missingIds` conta itens apagados.
 */
export function checkBundle(
  tier: BundleTier | null,
  items: ShopItem[],
  price: number,
  missingIds = 0,
): BundleCheck {
  if (!tier) {
    return {
      ok: false,
      checks: [{ label: "Raridade definida", ok: false, detail: "Escolha Raro, Épico, Lendário ou Mítico" }],
      problems: ["Escolha a raridade do bundle (Raro, Épico, Lendário ou Mítico)."],
      offenders: new Set(),
      extras: 0,
      chromas: 0,
      upgrade: null,
      priceOk: false,
      onlyPrice: false,
    };
  }
  const rule = BUNDLE_RULES[tier];
  const checks: RuleCheck[] = [];
  const problems: string[] = [];
  const offenders = new Set<string>();

  const chromaItems = items.filter((it) => it.kind === "cosmetic" && isChromaItem(it));
  const counted = items.filter((it) => !(it.kind === "cosmetic" && isChromaItem(it)));
  const used = new Set<string>();

  for (const req of rule.reqs) {
    const matches = counted.filter((it) => {
      const s = slotOfItem(it);
      return s !== null && req.slots.includes(s) && !used.has(it.id);
    });
    if (matches.length === 0) {
      checks.push({ label: req.label, ok: false, detail: "falta" });
      problems.push(`Falta: ${req.label}.`);
    } else {
      // O primeiro cumpre o mínimo; os outros viram bônus.
      used.add(matches[0].id);
      checks.push({
        label: req.label,
        ok: true,
        detail: matches.length > 1 ? `${matches.length} itens` : matches[0].name,
      });
    }
  }

  const extras = counted.filter((it) => !used.has(it.id));
  if (extras.length > 0) {
    const names = extras.map((it) => {
      const s = slotOfItem(it);
      return s ? `${it.name} (${SLOT_LABELS[s] ?? s})` : it.name;
    });
    checks.push({ label: `Bônus: ${extras.length} item(ns) extra`, ok: true, bonus: true, detail: names.join(", ") });
  }

  // Chroma só acompanha o item base que está no bundle.
  const ids = new Set(items.map((it) => it.id));
  const orphanChromas = chromaItems.filter((c) => !ids.has(String(c.payload?.chroma_of)));
  for (const c of orphanChromas) offenders.add(c.id);
  if (orphanChromas.length > 0) {
    checks.push({ label: "Variações de cor com o item base", ok: false, detail: orphanChromas.map((c) => c.name).join(", ") });
    problems.push(`Variação de cor sem o item base no bundle: ${orphanChromas.map((c) => c.name).join(", ")}.`);
  }

  if (missingIds > 0) {
    checks.push({ label: "Itens existentes", ok: false, detail: `${missingIds} apagado(s) da loja` });
    problems.push(`${missingIds} item(ns) do bundle foram apagados da loja: remova da lista.`);
  }

  const countOk = counted.length >= rule.count;
  checks.push({
    label: `Mínimo ${rule.count} itens`,
    ok: countOk,
    detail: `${counted.length} no bundle${chromaItems.length ? ` + ${chromaItems.length} variação(ões) de cor` : ""}`,
  });
  if (!countOk) problems.push(`O ${rule.label} pede pelo menos ${rule.count} itens (tem ${counted.length}).`);

  const priceOk = price >= rule.min && price <= rule.max;
  checks.push({
    label: `Preço ${rule.min}–${rule.max} ✦`,
    ok: priceOk,
    detail: `${price} ✦`,
  });
  if (!priceOk) problems.push(`Preço fora da faixa ${rule.label}: use entre ${rule.min} e ${rule.max} ✦.`);

  return {
    ok: problems.length === 0,
    priceOk,
    onlyPrice: !priceOk && problems.length === 1,
    checks,
    problems,
    offenders,
    extras: extras.length,
    chromas: chromaItems.length,
    upgrade: suggestUpgrade(tier, counted),
  };
}
