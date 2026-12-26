// Small, local nearest-neighbour intent classifier. Words preserve exact matches,
// character trigrams let related forms and minor spelling errors share features.
// The model only proposes a topic. The resolver handles IDs and permissions.
const samples = {
  brief: [
    "give me a briefing",
    "what needs my attention today",
    "daily brief",
    "summarize my workload",
    "what is on my plate",
    "what should I do next",
    "overview of placements",
    "morning summary",
    "my priorities",
    "to do list",
    "whats urgent",
  ],
  pending: [
    "pending verification",
    "unverified profiles",
    "who is waiting for approval",
    "who needs verification",
    "academic records awaiting review",
    "pending student approvals",
    "who has not been verified",
    "students left to verify",
    "whose details changed",
  ],
  students: [
    "show all students",
    "student profile",
    "find a student",
    "how many people registered",
    "list CSE students",
    "students with a high cgpa",
    "tell me about this person",
    "how many students have backlogs",
    "what is his cgpa",
    "registered students",
    "student details",
  ],
  drives: [
    "which companies are hiring",
    "show placement drives",
    "open jobs",
    "highest package",
    "what openings are available",
    "recruiting companies",
    "job listings",
    "list open drives",
    "who is offering the most",
    "salary package",
    "roles at a company",
  ],
  closing: [
    "closing soon",
    "upcoming deadlines",
    "which drives expire this week",
    "whose deadline is next",
    "closing dates",
    "application deadlines",
    "last date to apply",
    "ending soon",
    "nearest deadline",
  ],
  interviews: [
    "interview schedule",
    "what interviews are coming up",
    "upcoming interviews",
    "next interviews",
    "my calendar",
    "show meetings tomorrow",
    "interviews today",
    "interview agenda",
    "when is the next interview",
    "how many interviews do we have",
  ],
  applicants: [
    "show applicants",
    "who applied",
    "list applications",
    "candidate status",
    "how many applied",
    "show her applications",
    "under review",
    "shortlisted candidates",
    "application history",
    "who is in the pipeline",
    "applications for a company",
    "show candidates",
  ],
  eligibility: [
    "who can apply",
    "eligible students",
    "why is he ineligible",
    "which drives can she apply to",
    "what is the eligibility criteria",
    "what does she qualify for",
    "who meets the requirements",
  ],
  stats: [
    "placement statistics",
    "selection rate",
    "interview conversion",
    "how are placements going",
    "how many offers",
    "analytics",
    "placement performance",
    "how many students got placed",
    "placements by branch",
    "offer count",
    "results summary",
  ],
  audit: [
    "recent activity",
    "audit log",
    "what changed",
    "last actions",
    "what did i do",
    "recent changes",
  ],
  help: [
    "hi",
    "hello",
    "hey",
    "help",
    "what tasks can you do",
    "what can you help me with",
    "how do I use this",
    "what can you do",
    "who are you",
  ],
};
export type Topic = keyof typeof samples;
export const clean = (s: string) =>
  s
    .toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();
function features(query: string) {
  const terms = new Map<string, number>();
  for (const word of clean(query).split(" ")) {
    if (
      !word ||
      /^(the|i|a|an|do|it|is|are|me|show|list|please|can|you|my|for|give|of|to|who|and|what|which|how|many|any|in|have|get|our|there|all|your|with|by|this|on|at|about|that|would|could|we|has|should|need)$/.test(
        word,
      )
    )
      continue;
    terms.set(word, 2);
    const padded = "^" + word + "$";
    for (let i = 0; i < padded.length - 2; i++)
      terms.set("~" + padded.slice(i, i + 3), 0.65);
  }
  return terms;
}
const docs = Object.entries(samples).flatMap(([label, texts]) =>
  texts.map((t) => ({ label: label as Topic, words: features(t) })),
);
const frequency = new Map<string, number>();
for (const { words } of docs)
  for (const key of words.keys())
    frequency.set(key, (frequency.get(key) ?? 0) + 1);
function vector(words: Map<string, number>) {
  let norm = 0;
  for (const [key, n] of words) {
    const df = frequency.get(key);
    const w = df ? n * (1 + Math.log((docs.length + 1) / (df + 1))) : 0;
    norm += w * w;
    words.set(key, w);
  }
  for (const [key, n] of words) words.set(key, n / (Math.sqrt(norm) || 1));
  return words;
}
for (const item of docs) vector(item.words);
export function classify(text: string): Topic | undefined {
  const v = vector(features(text));
  let top = 0.34,
    match: Topic | undefined;
  for (const { words, label } of docs) {
    let s = 0;
    for (const [term, n] of words) s += n * (v.get(term) ?? 0);
    if (s > top) {
      top = s;
      match = label;
    }
  }
  return match;
}
