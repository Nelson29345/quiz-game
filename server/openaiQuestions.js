export async function generateQuestions({ category, count = 20, difficulty = "mixed" }) {
  const system = [
    "You generate accurate and fun quiz questions for a friend group.",
    "Return only valid JSON that matches the schema. No markdown, no extra text.",
    "All questions must have exactly 4 choices and exactly one correct answer.",
    "Avoid ambiguous answers.",
    "Prefer gaming + gamer-culture tone, but keep facts correct.",
    "If category is 'League - Guess the Champ', make all questions type 'blackout' and set imageKey.",
    "If category is 'League', include about 30% blackout questions mixed in."
  ].join(" ");

  const user = [
    `Create ${count} questions for category: ${category}.`,
    `Difficulty: ${difficulty}.`,
    "Output JSON with shape:",
    "{questions:[{id,category,type,question,choices,answerIndex,explanation?,imageKey?}]}",
    "Rules:",
    "- id must be a unique string (uuid-like is fine).",
    "- type is 'mcq' or 'blackout'.",
    "- choices must be 4 short strings.",
    "- answerIndex must be 0..3.",
    "- explanation is optional and short.",
    "- imageKey: for blackout, set a key like 'ahri' or 'jett'. For non-blackout, set null or omit.",
    "Category guidance:",
    "- VALORANT: agents, maps, economy basics, terms",
    "- RuneScape: quests, skills, items, locations, memes",
    "- World of Warcraft: classes, raids, factions, expansions basics",
    "- Gaming History: consoles, studios, famous releases, esports moments",
    "- History: widely known history facts (no obscure dates unless clearly framed)"
  ].join("\n");

  const payload = {
    model: process.env.OPENAI_MODEL || "gpt-4o-mini",
    input: [
      { role: "system", content: system },
      { role: "user", content: user }
    ]
  };

  const res = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`OpenAI error ${res.status}: ${txt}`);
  }

  const data = await res.json();

  let text = null;
  for (const out of data.output || []) {
    for (const c of out.content || []) {
      if (c.type === "output_text" && typeof c.text === "string") {
        text = c.text;
        break;
      }
    }
    if (text) break;
  }

  if (!text) {
    throw new Error("OpenAI returned no text payload");
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("OpenAI returned invalid JSON. Raw:\n" + text);
  }

  if (!parsed.questions || !Array.isArray(parsed.questions)) {
    throw new Error("OpenAI JSON missing 'questions' array. Raw:\n" + text);
  }

  for (const q of parsed.questions) {
    if (!q.id || !q.category || !q.type || !q.question) throw new Error("Bad question shape");
    if (!Array.isArray(q.choices) || q.choices.length !== 4) throw new Error("Choices must be 4");
    if (typeof q.answerIndex !== "number" || q.answerIndex < 0 || q.answerIndex > 3) throw new Error("Bad answerIndex");
  }

  return parsed.questions;
}
