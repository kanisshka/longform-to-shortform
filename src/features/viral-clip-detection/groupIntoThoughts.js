import { readJobJson, writeJobJson } from "./jobStorage.js";

const PAUSE_SECONDS = 1; // a pause this long ends a thought
const MAX_THOUGHT_SECONDS = 30; // past this, a thought ends at the end of the current line

/*
  Step 4: join the transcript's lines into complete thoughts.

  Whisper often splits one sentence over two or more lines, and a clip must
  never start or end in the middle of a sentence. So the lines are joined back
  together until a thought is complete. Plain rules, no AI.
  The result is saved as thoughts.json in the job folder.
*/
export async function groupIntoThoughts(jobId) {
  const { segments } = await readJobJson(jobId, "transcript.json");
  const result = { thoughts: groupSegmentsIntoThoughts(segments) };
  await writeJobJson(jobId, "thoughts.json", result);
  return result;
}

// Joins Whisper's lines ({ start, end, text }) into thoughts of the same shape.
export function groupSegmentsIntoThoughts(segments) {
  const thoughts = [];
  let thought = null;

  for (const [index, segment] of segments.entries()) {
    thought = thought
      ? { ...thought, end: segment.end, text: `${thought.text} ${segment.text}` }
      : { ...segment };

    if (isEndOfThought(thought, segment, segments[index + 1])) {
      thoughts.push(thought);
      thought = null;
    }
  }
  return thoughts;
}

function isEndOfThought(thought, segment, nextSegment) {
  return (
    !nextSegment || // the transcript ends here
    endsSentence(segment.text) || // 1. the line ends with . ? or !
    nextSegment.start - segment.end >= PAUSE_SECONDS || // 2. the speaker pauses
    thought.end - thought.start > MAX_THOUGHT_SECONDS // 3. too long without a full stop
  );
}

// "She has opinions." and 'She said, "Stop!"' end a sentence.
// "So I was thinking..." doesn't: the speaker trails off mid-sentence.
// Step 5 uses this too: a clip may only end where a sentence ends.
export function endsSentence(text) {
  const withoutClosingQuotes = text.replace(/["'”’)\]]+$/, "");
  return /[.?!]$/.test(withoutClosingQuotes) && !withoutClosingQuotes.endsWith("...");
}
