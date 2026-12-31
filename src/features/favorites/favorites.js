import { readdir, rm } from "node:fs/promises";
import path from "node:path";
import { getJobFolder, jobFileExists, readJobJsonIfExists, writeJobJson } from "../viral-clip-detection/jobStorage.js";

/*
  The shorts marked with the heart. There is no database yet, so each is a small file in its video's folder (favorite-<rank>.json):
  two hearts pressed at once never overwrite each other, and a video that is deleted, or whose 24 hours run out, takes its
  favorites with it.
*/
const fileName = (rank) => `favorite-${rank}.json`;
const FILE_NAME = /^favorite-(\d+)\.json$/;

export const isFavorite = (jobId, rank) => jobFileExists(jobId, fileName(rank));

export async function setFavorite(jobId, rank, favorite, now = new Date()) {
  if (!favorite) await rm(path.join(getJobFolder(jobId), fileName(rank)), { force: true });
  else if (!(await isFavorite(jobId, rank))) await writeJobJson(jobId, fileName(rank), { addedAt: now.toISOString() });
}

// The favorites of one video: [{ rank, addedAt }].
export async function readFavorites(jobId) {
  const names = await readdir(getJobFolder(jobId)).catch(() => []);
  return Promise.all(
    names
      .map((name) => FILE_NAME.exec(name))
      .filter(Boolean)
      .map(async ([name, rank]) => ({ rank: Number(rank), addedAt: (await readJobJsonIfExists(jobId, name))?.addedAt ?? "" })),
  );
}
