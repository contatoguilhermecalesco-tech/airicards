// Régua oficial de bundles do airi (hierarquia estilo Riot).
// Cada raridade tem composição fixa de slots, quantidade exata e faixa de preço.
// Variações de cor (chromas) podem acompanhar o item base e não contam na régua.
import type { ShopItem } from "@/lib/shop";

export type BundleTier = "rare" | "epic" | "legendary" | "mythic";

export const BUNDLE_TIERS: BundleTier[] = ["rare", "epic", "legendary", "mythic"];

type SlotReq = { label: string; slots: string[] };

export type BundleRule = {
  label: string;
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

export type RuleCheck = { label: string; ok: boolean; detail?: string };

export type BundleCheck = {
  ok: boolean;
  /** Linhas do checklist (composição, quantidade, preço). */
  checks: RuleCheck[];
  /** Frases curtas do que falta corrigir. */
  problems: string[];
  /** Ids que não pertencem à régua (extras ou duplicados). */
  offenders: Set<string>;
  chromas: number;
};

/**
 * Confere um bundle contra a régua.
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
      chromas: 0,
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
      used.add(matches[0].id);
      if (matches.length > 1) {
        // Só um item por slot exigido; o resto fica sobrando.
        const extra = matches.slice(1);
        extra.forEach((x) => offenders.add(x.id));
        checks.push({ label: req.label, ok: false, detail: `${matches.length} itens — só 1 permitido` });
        problems.push(`${req.label}: tem ${matches.length}, a régua pede 1.`);
      } else {
        checks.push({ label: req.label, ok: true, detail: matches[0].name });
      }
    }
  }

  const leftovers = counted.filter((it) => !used.has(it.id) && !offenders.has(it.id));
  for (const it of leftovers) offenders.add(it.id);
  if (leftovers.length > 0) {
    const names = leftovers.map((it) => {
      const s = slotOfItem(it);
      return s ? `${it.name} (${SLOT_LABELS[s] ?? s})` : `${it.name} (${it.kind})`;
    });
    checks.push({ label: "Sem itens fora da régua", ok: false, detail: names.join(", ") });
    problems.push(`Fora da régua ${rule.label}: ${names.join(", ")}.`);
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

  const countOk = counted.length === rule.count && offenders.size === 0;
  checks.push({
    label: `${rule.count} itens`,
    ok: countOk,
    detail: `${counted.length} na régua${chromaItems.length ? ` + ${chromaItems.length} variação(ões) de cor` : ""}`,
  });

  const priceOk = price >= rule.min && price <= rule.max;
  checks.push({
    label: `Preço ${rule.min}–${rule.max} ✦`,
    ok: priceOk,
    detail: `${price} ✦`,
  });
  if (!priceOk) problems.push(`Preço fora da faixa ${rule.label}: use entre ${rule.min} e ${rule.max} ✦.`);

  return { ok: problems.length === 0, checks, problems, offenders, chromas: chromaItems.length };
}
