// Cheap, offline check for keyboard-mashing / nonsense input ("asdfgh", "qwerty zxcv", "!!!???", "aaaaaa").
// It runs BEFORE any model call, so gibberish never costs an LLM request and never gets an answer.
// Non-Latin scripts (Hindi, Telugu, Tamil, Arabic, CJK...) are not judged by the vowel rules, so real
// text in those languages is never rejected by mistake.

const LATIN_WORD = /^[a-z]+$/i;
const VOWELS = /[aeiouy]/i;
const ROW_RUNS = ["qwertyuiop", "asdfghjkl", "zxcvbnm", "1234567890"];

function wordLooksFake(w) {
  const s = w.toLowerCase();
  if (s.length < 3) return false;                      // "an", "of", "ok" are fine
  if (/(.)\1{3,}/.test(s)) return true;                // aaaa, hhhhh
  if (/^(.{1,3})\1{2,}$/.test(s)) return true;         // ababab, asdasdasd
  if (!VOWELS.test(s) && s.length >= 4) return true;   // "sdfgh", "hjkl" (no vowel at all)
  if (/[^aeiouy]{6,}/.test(s)) return true;            // 6+ consonants in a row
  if (s.length >= 4) {                                 // 4+ letters walking along a keyboard row
    for (const row of ROW_RUNS) {
      for (let i = 0; i + 4 <= s.length; i++) {
        const chunk = s.slice(i, i + 4);
        if (row.includes(chunk) || row.split("").reverse().join("").includes(chunk)) return true;
      }
    }
  }
  const letters = s.length, vowels = (s.match(/[aeiouy]/g) || []).length;
  return letters >= 7 && vowels / letters < 0.2;       // very few vowels for the length
}

// Returns a reason string if the text is gibberish, otherwise "".
// minWords: how many real words we expect (a brief needs more than a one-line question).
export function gibberishReason(text, { minWords = 1 } = {}) {
  const t = String(text ?? "").trim();
  if (!t) return "";
  const letters = (t.match(/\p{L}/gu) || []).length;
  if (letters < 2) return "That doesn't contain any readable words.";
  if (letters / t.replace(/\s/g, "").length < 0.5) return "That is mostly symbols or numbers, not words.";

  const words = t.split(/[^\p{L}\p{M}']+/u).filter(Boolean);
  if (words.length < minWords) return `Please write at least ${minWords} word${minWords > 1 ? "s" : ""}.`;

  const latin = words.filter((w) => LATIN_WORD.test(w));
  if (latin.length) {
    const fake = latin.filter(wordLooksFake).length;
    if (fake / latin.length >= 0.5 && fake >= 1) return "That looks like random characters, not a real sentence.";
  }
  const nonLatin = words.length - latin.length;
  if (!nonLatin && new Set(t.toLowerCase().replace(/\s/g, "")).size < 4 && t.length >= 6) return "That looks like repeated characters, not a real sentence.";
  return "";
}

// Throws a 422 the client already knows how to display (it shows data.error).
export function rejectGibberish(text, what = "input", opts) {
  const why = gibberishReason(text, opts);
  if (why) {
    const e = new Error(`I can't work with this ${what}. ${why} Please write it in a few clear words.`);
    e.status = 422;
    e.code = "GIBBERISH";
    throw e;
  }
}