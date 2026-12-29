// Parabel: conversa com a personagem, dica na hora e avaliação final (IA no servidor).
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { MAX_TURNS, episodeById, mergeObjectives, type ParabelEpisode } from "@/lib/parabel-episodes";

const Level = z.enum(["beginner", "intermediate", "advanced"]);
const EpisodeId = z.string().refine((id) => Boolean(episodeById(id)), "Episódio desconhecido");
const Messages = z
  .array(z.object({ role: z.enum(["assistant", "user"]), content: z.string().min(1).max(1200) }))
  .max(MAX_TURNS * 2 + 1);
const Objectives = z.array(z.string().max(40)).max(8);

export type ParabelConversationMessage = {
  role: "assistant" | "user";
  content: string;
};

export type ParabelFeedback = {
  score: number;
  criteria: { grammar: number; vocabulary: number; clarity: number; naturalness: number; contextFit: number; structure: number };
  overallFeedback: string;
  strengths: string[];
  corrections: { original: string; correction: string; explanation: string }[];
  naturalAlternative: string;
  nextSteps: string[];
  errorTags: string[];
  learningTip: string;
};

export type ParabelReply = { reply: string; translation: string; objectivesDone: string[]; done: boolean };

/** Pergunta à IA e devolve o JSON da resposta. */
async function askJson(system: string[], user: string[]): Promise<Record<string, unknown>> {
  const key = process.env.LOVABLE_API_KEY;
  if (!key) throw new Error("LOVABLE_API_KEY não configurada");
  const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": key },
    body: JSON.stringify({
      model: "google/gemini-3-flash-preview",
      messages: [{ role: "system", content: system.join(" ") }, { role: "user", content: user.join("\n\n") }],
      response_format: { type: "json_object" },
    }),
  });
  if (!res.ok) {
    if (res.status === 429) throw new Error("Muitos pedidos seguidos. Aguarde um instante.");
    if (res.status === 402) throw new Error("Créditos de IA esgotados no workspace.");
    throw new Error(`A IA não respondeu (${res.status}). Tente novamente.`);
  }
  const json = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  try {
    const parsed: unknown = JSON.parse(json.choices?.[0]?.message?.content ?? "");
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed as Record<string, unknown>;
  } catch {
    /* cai no erro abaixo */
  }
  throw new Error("A IA retornou uma resposta inesperada. Tente novamente.");
}

const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
const texts = (v: unknown) => (Array.isArray(v) ? v.map(text).filter(Boolean) : []);

function sceneLines(ep: ParabelEpisode, level: string) {
  return [
    `CENÁRIO: ${ep.title}`,
    `SITUAÇÃO: ${ep.context}`,
    `PERSONAGEM: ${ep.character.name} — ${ep.character.persona}`,
    `OBJETIVOS DO ALUNO: ${ep.objectives.map((x) => `${x.id} = ${x.label}`).join("; ")}`,
    `NÍVEL: ${level}`,
  ];
}

const transcript = (ep: ParabelEpisode, messages: ParabelConversationMessage[]) =>
  messages.map((m) => `${m.role === "user" ? "STUDENT" : ep.character.name.toUpperCase()}: ${m.content}`).join("\n");

/* ------------------------------- conversa ------------------------------- */

const ConversationInput = z.object({ episodeId: EpisodeId, level: Level, messages: Messages, objectivesDone: Objectives });

export const continueParabelConversation = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ConversationInput.parse(input))
  .handler(async ({ data }): Promise<ParabelReply> => {
    const ep = episodeById(data.episodeId)!;
    const parsed = await askJson(
      [
        "Você interpreta uma personagem em uma simulação de inglês do PARABEL. O aluno é um estudante brasileiro e deve conversar em inglês.",
        `Você é ${ep.character.name}, ${ep.character.persona}. Mantenha esse jeito em todas as falas e nunca diga que é uma IA.`,
        "Fale exclusivamente em inglês, com frases naturais e adequadas ao nível do aluno. BEGINNER: frases curtas e vocabulário comum; INTERMEDIATE: linguagem natural e perguntas de acompanhamento; ADVANCED: nuances, imprevistos e linguagem mais sofisticada.",
        "Você é o interlocutor do cenário, nunca o professor. Responda ao que o aluno realmente disse, sem exigir frases exatas. Faça uma pergunta ou apresente uma nova informação por turno para manter a conversa viva.",
        "Não traduza, não corrija explicitamente e não dê a resposta pronta. Introduza uma pequena complicação coerente quando houver espaço, especialmente nos níveis intermediário e avançado.",
        "A primeira fala deve iniciar a cena e convidar o aluno a falar. Seja breve (uma a três frases). Dê espaço para o aluno cumprir os objetivos, sem citá-los.",
        "Em objectivesDone, liste os ids dos objetivos que o ALUNO já cumpriu com as próprias falas em inglês, mesmo com erros. Nunca marque algo que só a personagem disse.",
        "translation é a tradução da sua fala para português do Brasil.",
        "Defina done=true apenas quando a situação estiver naturalmente resolvida e a sua fala for uma despedida ou conclusão. Caso contrário done=false.",
        'Responda SOMENTE JSON válido no formato {"reply":string,"translation":string,"objectivesDone":string[],"done":boolean}.',
      ],
      [
        ...sceneLines(ep, data.level),
        data.messages.length
          ? `CONVERSA:\n${transcript(ep, data.messages)}\n\nContinue a partir da última fala do estudante.`
          : "Inicie a conversa.",
      ],
    );
    const reply = text(parsed.reply);
    if (!reply) throw new Error("A IA retornou uma resposta inesperada. Tente novamente.");
    return {
      reply: reply.slice(0, 1200),
      translation: text(parsed.translation),
      // Na abertura o aluno ainda não falou: nada pode estar cumprido.
      objectivesDone: data.messages.length ? mergeObjectives(ep, data.objectivesDone, parsed.objectivesDone) : [],
      done: data.messages.length > 0 && parsed.done === true,
    };
  });

/* --------------------------------- dica --------------------------------- */

export type ParabelHint = { tip: string; starter: string };

export const hintParabel = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => ConversationInput.parse(input))
  .handler(async ({ data }): Promise<ParabelHint> => {
    const ep = episodeById(data.episodeId)!;
    const pending = ep.objectives.filter((x) => !data.objectivesDone.includes(x.id));
    const parsed = await askJson(
      [
        "Você ajuda um estudante brasileiro que travou no meio de uma conversa em inglês.",
        "tip: uma frase curta em português dizendo o que a personagem quer saber e o que ele poderia responder.",
        "starter: só o COMEÇO de uma resposta em inglês, no nível do aluno, terminando com reticências. Nunca entregue a frase completa.",
        'Responda SOMENTE JSON válido: {"tip":string,"starter":string}.',
      ],
      [
        ...sceneLines(ep, data.level),
        `OBJETIVOS QUE FALTAM: ${pending.map((x) => x.label).join("; ") || "nenhum, ele pode encerrar a conversa"}`,
        `CONVERSA:\n${transcript(ep, data.messages)}`,
      ],
    );
    const tip = text(parsed.tip);
    if (!tip) throw new Error("Não consegui pensar em uma dica agora. Tente de novo.");
    return { tip, starter: text(parsed.starter) };
  });

/* ------------------------------- avaliação ------------------------------ */

const EvaluateInput = z.object({
  episodeId: EpisodeId,
  level: Level,
  /** Conversa inteira; na nova tentativa, só a resposta reescrita. */
  messages: Messages.min(1),
  objectivesDone: Objectives,
  /** Nova tentativa depois do resultado: o que ele acabou de aprender. */
  retryTips: z.string().max(4000).optional(),
});

export const evaluateParabel = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => EvaluateInput.parse(input))
  .handler(async ({ data }): Promise<ParabelFeedback> => {
    const ep = episodeById(data.episodeId)!;
    const mine = data.messages.filter((m) => m.role === "user").map((m) => m.content).join(" ");
    const done = ep.objectives.filter((x) => data.objectivesDone.includes(x.id)).map((x) => x.label);
    const parsed = await askJson(
      [
        "Você é o avaliador pedagógico do PARABEL, simulador de situações reais em inglês para estudantes brasileiros.",
        "Avalie SOMENTE as falas marcadas como STUDENT. Não exija frase-modelo: aceite respostas diferentes quando forem corretas, naturais e adequadas ao contexto.",
        "Explique em português brasileiro, de forma simples, respeitosa e didática. Avalie o sentido, não uma comparação literal.",
        "Dê notas de 0 a 100 para gramática, vocabulário, clareza, naturalidade, adequação ao contexto e estrutura. A nota geral reflete o conjunto sem punir excessivamente erros pequenos que não atrapalham a comunicação. Ajuste a expectativa ao nível.",
        "As falas podem vir de reconhecimento de voz: não corrija pontuação nem letras maiúsculas.",
        "Em corrections, aponte apenas erros reais ou trechos pouco naturais, do MAIS importante para o menos importante, no máximo 5. original deve ser um trecho exato do aluno. Se não houver erros, deixe vazio.",
        "naturalAlternative reescreve a fala mais fraca do aluno preservando a intenção, sem inventar informações.",
        "overallFeedback: no máximo duas frases. strengths e nextSteps: até 3 itens curtos cada.",
        "errorTags: etiquetas curtas e consistentes (verb_tense, articles, prepositions, word_order, verb_pattern, vocabulary, politeness, spelling, subject_verb). Inclua uma dica curta de aprendizagem.",
        'Responda SOMENTE JSON válido: {"score":number,"criteria":{"grammar":number,"vocabulary":number,"clarity":number,"naturalness":number,"contextFit":number,"structure":number},"overallFeedback":string,"strengths":string[],"corrections":[{"original":string,"correction":string,"explanation":string}],"naturalAlternative":string,"nextSteps":string[],"errorTags":string[],"learningTip":string}',
      ],
      [
        ...sceneLines(ep, data.level),
        data.retryTips
          ? `O aluno está refazendo a resposta depois de estudar estas orientações: ${data.retryTips}. Valorize o que ele aplicou.`
          : `OBJETIVOS CUMPRIDOS: ${done.join("; ") || "nenhum"}`,
        `FALAS:\n${transcript(ep, data.messages)}`,
      ],
    );
    const clamp = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? Math.round(Math.max(0, Math.min(100, v))) : 0);
    // Sem nota não dá para avaliar: melhor pedir de novo do que gravar um zero.
    if (typeof parsed.score !== "number") throw new Error("A IA retornou uma avaliação inesperada. Tente novamente.");
    const c = (parsed.criteria && typeof parsed.criteria === "object" ? parsed.criteria : {}) as Record<string, unknown>;
    const corrections = (Array.isArray(parsed.corrections) ? parsed.corrections : [])
      .map((x) => (x && typeof x === "object" ? (x as Record<string, unknown>) : {}))
      .map((x) => ({ original: text(x.original), correction: text(x.correction), explanation: text(x.explanation) }))
      .filter((x) => x.correction && x.correction !== x.original);
    return {
      score: clamp(parsed.score),
      criteria: {
        grammar: clamp(c.grammar), vocabulary: clamp(c.vocabulary), clarity: clamp(c.clarity),
        naturalness: clamp(c.naturalness), contextFit: clamp(c.contextFit), structure: clamp(c.structure),
      },
      overallFeedback: text(parsed.overallFeedback) || "Sua conversa foi avaliada.",
      strengths: texts(parsed.strengths),
      corrections: corrections.slice(0, 5),
      naturalAlternative: text(parsed.naturalAlternative) || mine,
      nextSteps: texts(parsed.nextSteps),
      errorTags: texts(parsed.errorTags).slice(0, 8),
      learningTip: text(parsed.learningTip) || "Revise as correções e tente usar essas estruturas em outra frase.",
    };
  });
