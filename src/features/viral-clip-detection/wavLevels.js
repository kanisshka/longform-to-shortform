import { open } from "node:fs/promises";

/*
  Reads how loud any stretch of audio.wav is (16,000 samples a second, mono, 16-bit, as Step 2 writes it).
  Only the asked-for stretch is read from disk, so a long video costs no memory.
*/
const SAMPLES_PER_SECOND = 16000;
const SAMPLES_PER_FRAME = 160; // 10 ms
const BYTES_PER_SAMPLE = 2;

// Opens the file, runs `work(readLevels)`, and closes it again.
export async function withWavLevels(wavPath, work) {
  const file = await open(wavPath, "r");
  try {
    const dataStart = await findSoundStart(file);

    // The loudness, in decibels, of every whole 10 ms between `from` and `to` (seconds).
    const readLevels = async (from, to) => {
      const bytes = Buffer.alloc(Math.round((to - from) * SAMPLES_PER_SECOND) * BYTES_PER_SAMPLE);
      const position = dataStart + Math.round(from * SAMPLES_PER_SECOND) * BYTES_PER_SAMPLE;
      const { bytesRead } = await file.read(bytes, 0, bytes.length, position);

      const levels = [];
      const frameBytes = SAMPLES_PER_FRAME * BYTES_PER_SAMPLE;
      for (let frame = 0; frame + frameBytes <= bytesRead; frame += frameBytes) {
        let sum = 0;
        for (let offset = frame; offset < frame + frameBytes; offset += BYTES_PER_SAMPLE) {
          sum += (bytes.readInt16LE(offset) / 32768) ** 2;
        }
        levels.push(10 * Math.log10(sum / SAMPLES_PER_FRAME + 1e-10)); // the tiny number keeps total silence finite
      }
      return levels;
    };

    return await work(readLevels);
  } finally {
    await file.close();
  }
}

// A WAV file starts with a short header; the sound begins 8 bytes after the word "data".
async function findSoundStart(file) {
  const header = Buffer.alloc(4096);
  await file.read(header, 0, header.length, 0);
  const data = header.indexOf("data");
  if (data < 0) throw new Error("The audio file of this video could not be read.");
  return data + 8;
}
