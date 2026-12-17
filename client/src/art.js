// Generated artwork helpers. Everything here is deterministic, so a project or persona
// always gets the same picture. Remote services are only a bonus: each has a local fallback.

export const hash = (s = "") => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
};

// Project covers are drawn locally from the idea text: same text, same picture, no network,
// so they can never hit a rate limit. An emoji "sticker" is picked from keywords in the idea.
const TOPICS = [
  [/food|meal|cook|chef|kitchen|restaurant|tiffin|recipe|snack|grocer/i, "🍲"],
  [/language|learn|study|course|school|educat|tutor|student|exam/i, "📚"],
  [/fitness|gym|workout|yoga|run|wellness|sleep/i, "💪"],
  [/health|medical|doctor|clinic|patient|care|therapy/i, "🩺"],
  [/money|financ|bank|invest|payment|budget|loan|insur/i, "💰"],
  [/travel|trip|hotel|flight|tour|holiday/i, "✈️"],
  [/music|song|audio|podcast|radio/i, "🎧"],
  [/game|gaming|play|esport/i, "🎮"],
  [/pet|dog|cat|vet/i, "🐶"],
  [/fashion|cloth|shoe|wear|jewel|beauty|cosmetic/i, "👗"],
  [/car|ride|bike|scooter|transport|delivery|logistic|drive/i, "🚲"],
  [/kid|child|baby|parent|toy/i, "🧸"],
  [/plant|garden|farm|eco|sustain|green|solar|climate/i, "🌱"],
  [/art|design|creative|culture|craft|museum|urban|photo|film/i, "🎨"],
  [/desk|furniture|home|apartment|room|decor|interior/i, "🛋️"],
  [/shop|store|retail|market|commerce|brand/i, "🛍️"],
  [/ai|data|software|app|platform|saas|code|developer|startup|tool/i, "💡"],
];
const SPARE = ["✨", "🚀", "🧩", "🔭", "🪄", "🎯"];

export function coverArt(input = "") {
  const h = hash(input);
  const hue = h % 360;
  const emoji = TOPICS.find(([re]) => re.test(input))?.[1] || SPARE[h % SPARE.length];
  const pick = (n, lo, hi) => lo + ((h >>> n) % (hi - lo));
  const blobs = [0, 1, 2, 3].map((i) => ({
    cx: pick(i * 3, 5, 95), cy: pick(i * 3 + 1, 5, 95), r: pick(i * 2, 18, 40),
    fill: `hsl(${(hue + i * 42) % 360} 82% ${70 - i * 4}%)`,
  }));
  const bits = [0, 1, 2, 3, 4, 5].map((i) => ({
    x: pick(i * 4 + 2, 6, 94), y: pick(i * 4 + 5, 8, 92), s: pick(i, 8, 20), shape: (h >> i) % 3,
  }));
  return { h, hue, emoji, blobs, bits };
}

// Persona portrait (DiceBear "notionists", free, no key), seeded by name and age.
export const avatarUrl = (p) => {
  const woman = /^(f|woman|girl)/i.test((p.gender || "").trim());
  return `https://api.dicebear.com/9.x/notionists/svg?seed=${encodeURIComponent(`${p.name}-${p.age || ""}`)}&radius=50${woman ? "&beardProbability=0" : ""}`;
};

// Local fallback cover: layered blobs in a palette derived from the text.
export function fallbackCover(input = "") {
  const h = hash(input);
  const hue = h % 360;
  const blobs = [0, 1, 2, 3].map((i) => {
    const x = (h >> (i * 3)) % 100, y = (h >> (i * 5 + 1)) % 100, r = 22 + ((h >> (i * 2)) % 30);
    return `<circle cx="${x}%" cy="${y}%" r="${r}%" fill="hsl(${(hue + i * 48) % 360} 80% ${72 - i * 5}%)" opacity=".7"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="420" preserveAspectRatio="none"><defs><filter id="b"><feGaussianBlur stdDeviation="38"/></filter></defs><rect width="100%" height="100%" fill="hsl(${hue} 70% 88%)"/><g filter="url(#b)">${blobs}</g></svg>`;
  return `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`;
}

// Relevant cover picture per project. The server writes a one-line visual description (imagePrompt) from the
// brief; a free text-to-image service draws it. The local SVG (coverArt) is always drawn underneath, so a slow,
// rate-limited or failed image never leaves a blank card. Swap the service by editing only this function.
const IMG_STYLE = ", soft pastel digital illustration, warm friendly colors, clean simple composition, no text, no letters, no logos";
export const coverImageUrl = (prompt, seed = 1) =>
  prompt ? `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt + IMG_STYLE)}?width=720&height=420&seed=${seed % 100000}&nologo=true` : null;