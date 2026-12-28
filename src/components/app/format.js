// 252 -> "04:12", 3852 -> "1:04:12"
export function clock(seconds) {
  const s = Math.max(0, Math.round(seconds)),
    h = Math.floor(s / 3600);
  const two = (n) => String(n).padStart(2, '0');
  return (h ? h + ':' : '') + two(Math.floor((s % 3600) / 60)) + ':' + two(s % 60);
}

// 38 -> "38 sec", 65 -> "1 min 5 sec"
export function runs(seconds) {
  const s = Math.max(0, Math.round(seconds)),
    m = Math.floor(s / 60);
  return m ? `${m} min${s % 60 ? ` ${s % 60} sec` : ''}` : `${s} sec`;
}

// Colours of the marks on the timeline, in order
export const TINTS = ['#e3a12b', '#3aa5dc', '#22c7b2', '#ec7fd6', '#f3c63b'];

// The words of a caption, with word number `lit` (counted from 0) in yellow
export const litWords = (caption, lit) => caption.split(' ').map((t, i) => ({ t, c: i === lit ? '#ffe14a' : '#fff' }));
