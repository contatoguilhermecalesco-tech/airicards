// Episódios do Parabel: situações, personagens, objetivos e regras puras de pontuação.
// A IA (parabel.functions.ts) lê os episódios daqui pelo id; a tela também.

export type ParabelLevel = "beginner" | "intermediate" | "advanced";
export type ParabelShelf = "travel" | "daily" | "work" | "contact";
export type ParabelObjective = { id: string; label: string };
export type ParabelEpisode = {
  id: string;
  title: string;
  shelf: ParabelShelf;
  /** Tema das expressões de apoio. */
  category: "Dia a dia" | "Viagem" | "Profissional" | "Comunicação" | "Resolução de problemas";
  /** Quem fala com o aluno. `persona` vai para a IA. */
  character: { name: string; role: string; persona: string };
  context: string;
  objectives: ParabelObjective[];
};

export const LEVELS: { id: ParabelLevel; label: string; challenge: string }[] = [
  { id: "beginner", label: "Básico", challenge: "Faça pedidos e responda perguntas diretas." },
  { id: "intermediate", label: "Intermediário", challenge: "Explique preferências e lide com uma mudança." },
  { id: "advanced", label: "Avançado", challenge: "Negocie uma solução com autonomia e naturalidade." },
];

export const SHELVES: { id: ParabelShelf; label: string }[] = [
  { id: "travel", label: "Viagem" },
  { id: "daily", label: "Dia a dia" },
  { id: "work", label: "Trabalho" },
  { id: "contact", label: "Mensagens e problemas" },
];

const o = (id: string, label: string): ParabelObjective => ({ id, label });

export const EPISODES: ParabelEpisode[] = [
  {
    id: "hotel", title: "Check-in no hotel", shelf: "travel", category: "Viagem",
    character: { name: "Grace", role: "Recepcionista", persona: "a warm, organized hotel receptionist finishing a long shift" },
    context: "Você chegou ao hotel, tem uma reserva em seu nome e precisa fazer o check-in. Confirme os dados e pergunte sobre o café da manhã.",
    objectives: [o("reservation", "Diga que tem uma reserva"), o("details", "Confirme seus dados"), o("breakfast", "Pergunte do café da manhã")],
  },
  {
    id: "airport", title: "Voo cancelado", shelf: "travel", category: "Viagem",
    character: { name: "Marcus", role: "Atendente", persona: "a patient but overloaded airline agent dealing with a long line" },
    context: "Seu voo foi cancelado. Converse com um funcionário da companhia aérea para entender as opções e reorganizar sua viagem.",
    objectives: [o("problem", "Explique o que aconteceu"), o("options", "Pergunte quais são as opções"), o("choice", "Escolha uma solução")],
  },
  {
    id: "hosting", title: "O quarto errado", shelf: "travel", category: "Viagem",
    character: { name: "Oliver", role: "Anfitrião", persona: "a friendly rental host who is slightly defensive about the place" },
    context: "Você chegou à acomodação reservada, mas o quarto não está como anunciado. Explique a situação ao responsável e proponha uma solução.",
    objectives: [o("issue", "Conte o que está diferente"), o("impact", "Explique por que isso atrapalha"), o("solution", "Proponha uma solução")],
  },
  {
    id: "restaurant", title: "Mesa para um", shelf: "daily", category: "Dia a dia",
    character: { name: "Sofia", role: "Garçonete", persona: "a cheerful waitress who loves recommending dishes" },
    context: "Você está em um restaurante no exterior. O atendente pergunta o que deseja. Peça uma refeição, pergunte sobre um ingrediente e solicite uma bebida.",
    objectives: [o("meal", "Peça um prato"), o("ingredient", "Pergunte de um ingrediente"), o("drink", "Peça uma bebida")],
  },
  {
    id: "driver", title: "Corrida pela cidade", shelf: "daily", category: "Dia a dia",
    character: { name: "Ray", role: "Motorista", persona: "a talkative ride-share driver who knows every shortcut" },
    context: "Você está em um carro por aplicativo. Confirme o destino, explique uma preferência de rota e faça uma pergunta sobre o trajeto.",
    objectives: [o("destination", "Confirme o destino"), o("route", "Diga qual caminho prefere"), o("question", "Pergunte algo do trajeto")],
  },
  {
    id: "shopping", title: "Veio com defeito", shelf: "daily", category: "Dia a dia",
    character: { name: "Chloe", role: "Vendedora", persona: "a polite shop assistant who follows the store policy closely" },
    context: "Você comprou um produto que veio com defeito. Explique o problema na loja e pergunte sobre troca ou reembolso.",
    objectives: [o("product", "Diga o que comprou"), o("defect", "Explique o defeito"), o("refund", "Peça troca ou reembolso")],
  },
  {
    id: "doctor", title: "Consulta médica", shelf: "daily", category: "Dia a dia",
    character: { name: "Dr. Patel", role: "Clínico geral", persona: "a calm, attentive family doctor who asks precise questions" },
    context: "Você está em uma consulta no exterior. Explique ao profissional o que está sentindo, há quanto tempo e como isso afeta sua rotina.",
    objectives: [o("symptom", "Descreva o que sente"), o("time", "Diga há quanto tempo"), o("routine", "Conte como afeta sua rotina")],
  },
  {
    id: "interview", title: "Entrevista de emprego", shelf: "work", category: "Profissional",
    character: { name: "Diana", role: "Recrutadora", persona: "a sharp, fair recruiter who wants concrete examples" },
    context: "Você está em uma entrevista. O recrutador pede que fale sobre sua experiência, suas habilidades e por que deseja a vaga.",
    objectives: [o("experience", "Fale da sua experiência"), o("skill", "Mostre uma habilidade"), o("why", "Diga por que quer a vaga")],
  },
  {
    id: "meeting", title: "Sua ideia na reunião", shelf: "work", category: "Profissional",
    character: { name: "Kenji", role: "Colega de equipe", persona: "a curious teammate who politely challenges ideas" },
    context: "Você participa de uma reunião de equipe. Apresente uma ideia, explique seu ponto de vista e responda a uma pergunta de um colega.",
    objectives: [o("idea", "Apresente uma ideia"), o("reason", "Explique seu motivo"), o("answer", "Responda à pergunta do colega")],
  },
  {
    id: "call", title: "Ligação profissional", shelf: "work", category: "Profissional",
    character: { name: "Harriet", role: "Secretária", persona: "an efficient, formal receptionist screening phone calls" },
    context: "Você liga para uma empresa para falar com uma pessoa específica. Apresente-se, explique o motivo e peça para deixar um recado, se necessário.",
    objectives: [o("intro", "Apresente-se"), o("reason", "Explique o motivo da ligação"), o("message", "Deixe um recado")],
  },
  {
    id: "email", title: "E-mail formal", shelf: "work", category: "Profissional",
    character: { name: "Mr. Collins", role: "Gerente", persona: "a formal customer relations manager who replies by email, always signing his messages" },
    context: "Escreva para uma empresa ou profissional para solicitar uma informação e explicar brevemente o motivo do contato. Use tom educado e estrutura adequada.",
    objectives: [o("greeting", "Abra com uma saudação formal"), o("request", "Peça a informação"), o("closing", "Encerre com educação")],
  },
  {
    id: "message", title: "Mensagem de um amigo", shelf: "contact", category: "Comunicação",
    character: { name: "Leo", role: "Amigo", persona: "an easygoing friend texting casually about weekend plans" },
    context: "Você recebeu uma mensagem de alguém que conhece. Responda de forma natural, considerando o tom e a intenção da conversa.",
    objectives: [o("reply", "Responda ao que ele disse"), o("ask", "Faça uma pergunta de volta"), o("plan", "Combine alguma coisa")],
  },
  {
    id: "appointment", title: "Mudar o horário", shelf: "contact", category: "Comunicação",
    character: { name: "Nora", role: "Assistente", persona: "a helpful scheduling assistant with a nearly full calendar" },
    context: "Você precisa marcar um compromisso, mas o horário oferecido não funciona. Sugira outra data ou horário de maneira educada.",
    objectives: [o("decline", "Diga que o horário não serve"), o("suggest", "Sugira outro horário"), o("confirm", "Confirme o combinado")],
  },
  {
    id: "billing", title: "Cobrança em dobro", shelf: "contact", category: "Resolução de problemas",
    character: { name: "Brian", role: "Suporte do cartão", persona: "a by-the-book credit card support agent who must verify details" },
    context: "Você percebeu uma cobrança duplicada no cartão. Entre em contato com o atendimento, explique o problema e solicite uma solução.",
    objectives: [o("charge", "Explique a cobrança"), o("details", "Dê a data ou o valor"), o("refund", "Peça o estorno")],
  },
];

export const PHRASES: Record<ParabelEpisode["category"], { en: string; pt: string }[]> = {
  "Dia a dia": [
    { en: "I'd like...", pt: "Eu gostaria de..." },
    { en: "Could I have...?", pt: "Poderia me trazer...?" },
    { en: "Could you help me, please?", pt: "Você poderia me ajudar, por favor?" },
    { en: "The problem is...", pt: "O problema é..." },
  ],
  "Viagem": [
    { en: "I have a reservation under...", pt: "Tenho uma reserva em nome de..." },
    { en: "Could you tell me where... is?", pt: "Poderia me dizer onde fica...?" },
    { en: "There's a problem with my booking.", pt: "Há um problema com a minha reserva." },
    { en: "What are my options?", pt: "Quais são minhas opções?" },
  ],
  "Profissional": [
    { en: "Thank you for taking the time to meet with me.", pt: "Obrigado por reservar um tempo para conversar comigo." },
    { en: "I'd like to clarify...", pt: "Gostaria de esclarecer..." },
    { en: "In my experience...", pt: "Na minha experiência..." },
    { en: "Would it be possible to...?", pt: "Seria possível...?" },
  ],
  "Comunicação": [
    { en: "Thanks for getting back to me.", pt: "Obrigado por me responder." },
    { en: "Just to make sure I understand...", pt: "Só para ter certeza de que entendi..." },
    { en: "Would another time work for you?", pt: "Outro horário funcionaria para você?" },
    { en: "I appreciate your help.", pt: "Agradeço sua ajuda." },
  ],
  "Resolução de problemas": [
    { en: "I noticed an issue with...", pt: "Percebi um problema com..." },
    { en: "I was charged twice.", pt: "Fui cobrado duas vezes." },
    { en: "Could you look into this?", pt: "Poderia verificar isso?" },
    { en: "I'd like to request a refund.", pt: "Gostaria de solicitar um reembolso." },
  ],
};

export function episodeById(id: string): ParabelEpisode | undefined {
  return EPISODES.find((e) => e.id === id);
}

/* -------------------------------- regras -------------------------------- */

/** Máximo de falas do aluno em uma conversa. */
export const MAX_TURNS = 8;
/** Falas mínimas para a conversa valer como sessão de estudo. */
export const MIN_TURNS_FOR_REWARD = 3;
export const STAR_SCORE = 75;

/** Junta os objetivos já cumpridos com os novos; ignora ids que não são do episódio. */
export function mergeObjectives(ep: ParabelEpisode, done: string[], fresh: unknown): string[] {
  const incoming = Array.isArray(fresh) ? fresh.filter((x): x is string => typeof x === "string") : [];
  const all = new Set([...done, ...incoming]);
  return ep.objectives.map((x) => x.id).filter((id) => all.has(id));
}

/** 1 estrela por concluir, 1 por cumprir todos os objetivos, 1 pela nota. */
export function starsFor(score: number, objectivesDone: number, objectivesTotal: number): 1 | 2 | 3 {
  return (1 + (objectivesDone >= objectivesTotal ? 1 : 0) + (score >= STAR_SCORE ? 1 : 0)) as 1 | 2 | 3;
}

type Played = { scenarioId: string; level: string; stars?: number; retry?: boolean };

/** Melhor resultado do episódio (simulações antigas, sem estrelas, valem 1). */
export function bestStars(history: Played[], episodeId: string, level?: ParabelLevel): number {
  return history
    .filter((h) => h.scenarioId === episodeId && !h.retry && (!level || h.level === level))
    .reduce((best, h) => Math.max(best, h.stars ?? 1), 0);
}

/** Próximo episódio sugerido: o primeiro com menos estrelas no nível. */
export function suggestEpisode(history: Played[], level: ParabelLevel): ParabelEpisode {
  return EPISODES.reduce((pick, e) => (bestStars(history, e.id, level) < bestStars(history, pick.id, level) ? e : pick), EPISODES[0]);
}
