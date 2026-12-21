/*
  The explanation of a clip without the AI, for when the AI cannot be used for now. It is built only from facts that are really known:
  the clip's viral score and the reason it was picked, its length, the hook line, and the clip's own sentences. It says less than the AI
  would, and it says so ("basic").
*/
const words = (text) => text.toLowerCase().match(/[a-z0-9']+/g) ?? [];
const STOP = new Set(["the", "a", "an", "and", "or", "of", "to", "in", "is", "it", "that", "this", "you", "your", "do", "does", "are", "for", "on", "with", "i", "we", "how", "why", "what"]);

// How much of the hook's meaningful words come back later in the clip, 0 to 1.
function hookMatch(hookText, clipText) {
  const wanted = words(hookText).filter((word) => !STOP.has(word));
  if (wanted.length === 0) return 0;
  const spoken = new Set(words(clipText));
  return wanted.filter((word) => spoken.has(word)).length / wanted.length;
}

export function explainWithoutAI({ score, seconds, hookText, reason, clipText }) {
  const sentences = clipText.split(/(?<=[.?!])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
  const first = sentences[0] ?? "";
  const last = sentences.at(-1) ?? "";
  const match = hookText ? hookMatch(hookText, clipText) : 0;
  const endsClean = /[.?!]$/.test(last);

  const hook = !hookText
    ? { rating: "weak", text: "This short has no hook line on its cover. A line in the first moments gives a viewer a reason to stay." }
    : match >= 0.5
      ? { rating: "strong", text: `The hook "${hookText}" comes from what is really said in the clip, so it keeps its promise.` }
      : { rating: "ok", text: `The hook "${hookText}" is only loosely tied to the words in the clip. Check that it matches what the speaker says.` };
  const middle = {
    rating: "ok",
    text: reason || `The clip runs ${seconds} seconds and keeps to one idea.`,
  };
  const ending = endsClean
    ? { rating: "ok", text: `It ends on a full sentence: "${last.length > 110 ? `${last.slice(0, 107)}...` : last}"` }
    : { rating: "weak", text: "It stops in the middle of a sentence. A cut a little later or earlier would end it cleaner." };

  const improve = [];
  if (!hookText) improve.push("Add a hook line from the Hook style row.");
  else if (match < 0.5) improve.push("Pick another hook text that uses words from the clip.");
  if (!endsClean) improve.push("Trim the end so it finishes on a complete sentence.");
  if (seconds > 60) improve.push("It is over a minute. Shorter clips are watched to the end more often.");
  if (improve.length === 0) improve.push("Nothing stands out to fix. Check the captions once, then post it.");

  const engaging = [];
  if (score !== null) engaging.push(`It scored ${score} out of 100 when the video was searched for its best moments.`);
  if (first.endsWith("?")) engaging.push("It opens with a question, which makes people wait for the answer.");
  engaging.push(`It is ${seconds} seconds long, a length that suits short-form platforms.`);

  const verdict =
    score !== null && score >= 75
      ? "A strong pick: it scored high when the video was searched, so it is worth posting."
      : "A decent pick. Read the notes below before you post it.";
  return { verdict, hook, middle, ending, engaging, improve };
}
