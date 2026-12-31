// "Is this video theirs?" is asked for every picture and video file, so each person's list is fetched once and remembered.

const FRESH_MS = 5 * 60_000;

// The videos a login may see. The database itself only lets the person's own rows through (supabase/migrations).
export async function videoIdsOf(supabase) {
  const { data, error } = await supabase.from("videos").select("id").is("deleted_at", null);
  if (error) throw new Error(`The list of videos could not be read: ${error.message}`);
  return new Set(data.map((row) => row.id));
}

export function makeOwnershipCheck({ now = Date.now } = {}) {
  const known = new Map(); // user id -> { at, ids: a promise of a Set }
  return async function owns(userId, videoId, loadIds) {
    let entry = known.get(userId);
    if (entry && now() - entry.at < FRESH_MS && (await entry.ids).has(videoId)) return true;
    // not in what is remembered: ask again, it may have just been added
    entry = { at: now(), ids: loadIds() };
    known.set(userId, entry);
    entry.ids.catch(() => known.delete(userId));
    return (await entry.ids).has(videoId);
  };
}
