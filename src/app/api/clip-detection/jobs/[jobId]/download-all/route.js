import { createReadStream } from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { describeFinalShort, getFinalVideoFileName } from "@/features/final-short/runFinalShort";
import { findJob, getJobFolder, readJobJsonIfExists } from "@/features/viral-clip-detection/jobStorage";

/*
  GET /api/clip-detection/jobs/<jobId>/download-all
  Every finished short of this video in one ZIP file, for the "Download all" button.
  The videos are already compressed, so they are stored as they are (no zip library needed) and streamed, never held in memory.
  Only shorts that are really made are included; 404 when there are none.
*/
export async function GET(_request, { params }) {
  const { jobId } = await params;
  if (!(await findJob(jobId))) return new Response("This video was not found.", { status: 404 });

  const clips = (await readJobJsonIfExists(jobId, "clips.json"))?.clips ?? [];
  const files = [];
  for (const clip of clips) {
    if ((await describeFinalShort(jobId, clip.rank)).ready) {
      files.push({ name: `short-${clip.position ?? clip.rank}.mp4`, file: path.join(getJobFolder(jobId), getFinalVideoFileName(clip.rank)) });
    }
  }
  if (files.length === 0) return new Response("No short is ready yet.", { status: 404 });

  return new Response(zipStream(files), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="shorts.zip"',
      "Cache-Control": "no-store",
    },
  });
}

const u16 = (n) => Buffer.from([n & 255, (n >> 8) & 255]);
const u32 = (n) => Buffer.from([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]);

// A ZIP written piece by piece: for each file a header, its bytes, and a small "descriptor" with the size and checksum
// (so the file is read once). At the end the list of files.
function zipStream(files) {
  const entries = [];
  let offset = 0;
  let iterator;

  async function* pieces() {
    for (const { name, file } of files) {
      const nameBytes = Buffer.from(name);
      const headerOffset = offset;
      const header = Buffer.concat([u32(0x04034b50), u16(20), u16(0x0808), u16(0), u16(0), u16(0x21), u32(0), u32(0), u32(0), u16(nameBytes.length), u16(0), nameBytes]);
      offset += header.length;
      yield header;

      let crc = 0;
      let size = 0;
      for await (const chunk of createReadStream(file)) {
        crc = zlib.crc32(chunk, crc);
        size += chunk.length;
        offset += chunk.length;
        yield chunk;
      }
      const descriptor = Buffer.concat([u32(0x08074b50), u32(crc), u32(size), u32(size)]);
      offset += descriptor.length;
      yield descriptor;
      entries.push({ nameBytes, crc, size, headerOffset });
    }

    const directoryStart = offset;
    let directorySize = 0;
    for (const e of entries) {
      const record = Buffer.concat([u32(0x02014b50), u16(20), u16(20), u16(0x0808), u16(0), u16(0), u16(0x21), u32(e.crc), u32(e.size), u32(e.size), u16(e.nameBytes.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(e.headerOffset), e.nameBytes]);
      directorySize += record.length;
      yield record;
    }
    yield Buffer.concat([u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length), u32(directorySize), u32(directoryStart), u16(0)]);
  }

  return new ReadableStream({
    start() {
      iterator = pieces();
    },
    async pull(controller) {
      const { value, done } = await iterator.next();
      if (done) controller.close();
      else controller.enqueue(new Uint8Array(value));
    },
    async cancel() {
      await iterator.return();
    },
  });
}
