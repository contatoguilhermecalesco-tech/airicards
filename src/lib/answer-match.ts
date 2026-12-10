// Fuzzy matcher para respostas de tradução.
// Aceita variações ortográficas leves, remove acentos, pontuação e artigos comuns.

function stripAccents(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

const FILLER = new Set([
  "o", "a", "os", "as", "um", "uma", "uns", "umas",
  "de", "do", "da", "dos", "das",
  "e", "ou", "que", "pra", "para", "the", "to", "of",
]);

export function normalize(input: string): string {
  return stripAccents(input)
    .toLowerCase()
    .replace(/[.,;:!?¿¡"'`´()\[\]{}\-–—/\\]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function tokens(s: string): string[] {
  return normalize(s)
    .split(" ")
    .filter((t) => t.length > 0 && !FILLER.has(t));
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] =
        a[i - 1] === b[j - 1]
          ? prev
          : 1 + Math.min(prev, dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[b.length];
}

export type MatchResult = {
  correct: boolean;
  similarity: number; // 0..1
  bestExpected: string;
};

// Uma resposta esperada pode ter alternativas separadas por "/" ou ";" ou " | ".
function splitAccepted(back: string): string[] {
  return back
    .split(/\s*(?:\/|;|\||,\s*ou\s+|\s+ou\s+)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Texto entre parênteses é complemento opcional: o nome do filme no Pack
 * Cinema ("Eu voltarei. (O Exterminador do Futuro)"), um contexto
 * ("Assar (no forno)") etc. Quem digita só a resposta acerta.
 */
export function stripNotes(s: string): string {
  return s
    .replace(/\s*\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

type Candidate = { text: string; show: string };

/**
 * Formas aceitas para uma resposta:
 * - o verso inteiro, com e sem os parênteses (frases como "Janela ou
 *   corredor?" valem inteiras, mesmo tendo "ou");
 * - cada alternativa ("A / B", "A ou B"), separada só fora dos parênteses
 *   (assim "Maratonar (séries/filmes)" não vira dois pedaços).
 * `show` é o que aparece como resposta certa (mantém o complemento).
 */
function acceptedAnswers(expected: string): Candidate[] {
  const full = expected.trim();
  const bare = stripNotes(full);
  const list: Candidate[] = [
    { text: full, show: full },
    { text: bare, show: full },
  ];
  const alts = splitAccepted(bare);
  if (alts.length > 1) for (const a of alts) list.push({ text: a, show: a });
  const seen = new Set<string>();
  return list.filter((c) => {
    const k = normalize(c.text);
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

export function matchAnswer(userInput: string, expected: string): MatchResult {
  const candidates = acceptedAnswers(expected);
  let best: MatchResult = { correct: false, similarity: 0, bestExpected: expected };

  const user = normalize(userInput);
  const userTokens = tokens(userInput);

  for (const { text: cand, show } of candidates) {
    const target = normalize(cand);
    if (!target) continue;

    // Exato
    if (user === target) {
      return { correct: true, similarity: 1, bestExpected: show };
    }

    // Distância de edição normalizada
    const dist = levenshtein(user, target);
    const maxLen = Math.max(user.length, target.length);
    const sim = 1 - dist / Math.max(1, maxLen);

    // Tokens (Jaccard) para respostas com ordem/artigo diferentes
    const candTokens = tokens(cand);
    const setA = new Set(userTokens);
    const setB = new Set(candTokens);
    const inter = [...setA].filter((t) => setB.has(t)).length;
    const union = new Set([...setA, ...setB]).size || 1;
    const jaccard = inter / union;

    const score = Math.max(sim, jaccard);

    // Limiar dinâmico: respostas curtas exigem mais precisão
    const tolerance =
      target.length <= 4 ? 0 :
      target.length <= 8 ? 1 :
      target.length <= 14 ? 2 : 3;

    const correct =
      dist <= tolerance ||
      (jaccard >= 0.75 && candTokens.length >= 2) ||
      sim >= 0.88;

    if (score > best.similarity) {
      best = { correct, similarity: score, bestExpected: show };
    }
    if (correct) return { correct: true, similarity: score, bestExpected: show };
  }

  return best;
}

// Retorna partes com destaque de diferença simples caractere-a-caractere.
export function diffChars(user: string, expected: string): Array<{ ch: string; ok: boolean }> {
  const u = normalize(user);
  const e = normalize(expected);
  const out: Array<{ ch: string; ok: boolean }> = [];
  const len = Math.max(u.length, e.length);
  for (let i = 0; i < len; i++) {
    const cu = u[i] ?? "";
    const ce = e[i] ?? "";
    out.push({ ch: expected[i] ?? "", ok: cu === ce });
  }
  return out;
}

/**
 * Dica Arcana: a primeira letra de cada palavra, o resto vira "_".
 * Usa a primeira alternativa, sem o complemento entre parênteses.
 * "Eu voltarei. (O Exterminador do Futuro)" → "E_ v_______."
 */
export function hintMask(expected: string): string {
  const main = stripNotes(expected).split(/\s*(?:\/|;|\|)\s*/)[0] ?? "";
  return main.replace(/[\p{L}\p{N}]+/gu, (w) => w[0] + "_".repeat(w.length - 1));
}
