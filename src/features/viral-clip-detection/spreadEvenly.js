// Picks `count` items spread evenly along the list, like every 4th one.
// If there are no more than `count` items, all of them are kept.
export function spreadEvenly(items, count) {
  if (items.length <= count) return items;
  // The middle of each of `count` equal parts of the list.
  return Array.from({ length: count }, (_, part) => items[Math.floor(((part + 0.5) * items.length) / count)]);
}
