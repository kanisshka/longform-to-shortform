/*
  What the plans allow, and what to say when they don't. The plans themselves are data, in Supabase's `plans` table (see
  supabase/migrations/20261230000000_plans.sql): change a price or a limit there. Nothing here is server code, so the
  pricing page and the browser use it too.

  `account` is what one person may do now: { plan, videosLeft, minutesLeft }, where null means "no limit". An account that is
  null altogether means the plans table has not been set up, and then nothing is limited.
*/

// The same plans as the table's first rows, shown on the pricing page when the table cannot be reached (planRules.test.js
// checks that they agree). Limits are only ever enforced from the table.
export const DEFAULT_PLANS = [
  { id: "free", name: "Free trial", price: 0, minutesPerMonth: null, videosEver: 1, maxVideoMinutes: 20, shortsPerVideo: 5, shortsText: "Up to 5 shorts", keepHours: 24, watermark: true, onSale: true, listed: true },
  { id: "starter", name: "Starter", price: 12, minutesPerMonth: 80, videosEver: null, maxVideoMinutes: 30, shortsPerVideo: 10, shortsText: "Up to 10 shorts per video", keepHours: 72, watermark: false, onSale: false, listed: true },
  { id: "creator", name: "Creator", price: 29, minutesPerMonth: 200, videosEver: null, maxVideoMinutes: 60, shortsPerVideo: 20, shortsText: "15+ shorts possible per video", keepHours: 72, watermark: false, onSale: false, listed: true },
  { id: "studio", name: "Studio", price: 59, minutesPerMonth: 420, videosEver: null, maxVideoMinutes: 120, shortsPerVideo: 20, shortsText: "15+ shorts possible per video", keepHours: 72, watermark: false, onSale: false, listed: true },
];

export const TRIAL = "free"; // the plan every new account is on

// A row of the table, in this file's names.
export function planFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    price: Number(row.price_usd),
    minutesPerMonth: row.minutes_per_month,
    videosEver: row.videos_ever,
    maxVideoMinutes: row.max_video_minutes,
    shortsPerVideo: row.shorts_per_video,
    shortsText: row.shorts_text,
    keepHours: row.keep_hours,
    watermark: row.watermark,
    onSale: row.on_sale,
    listed: row.listed,
  };
}

/*
  What is left of a plan, from the person's rows in the `usage` table ({ state, plan, minutes, created_at }).
  A row that is "released" (the video gave nothing) does not count. Videos are counted for life. Minutes are counted per
  calendar month (UTC), and the trial's minutes are not taken from a paid month.
*/
export function whatIsLeft(plan, rows, now = new Date()) {
  const counted = rows.filter((row) => row.state !== "released");
  const month = now.toISOString().slice(0, 7); // "2026-12"
  const used = counted
    .filter((row) => row.plan !== TRIAL && new Date(row.created_at).toISOString().slice(0, 7) === month)
    .reduce((sum, row) => sum + Number(row.minutes), 0);
  return {
    videosLeft: plan.videosEver === null ? null : Math.max(0, plan.videosEver - counted.length),
    minutesLeft: plan.minutesPerMonth === null ? null : Math.max(0, Math.round((plan.minutesPerMonth - used) * 100) / 100),
  };
}

// How long a video is kept: "24 hours", or "3 days" from more than two days up.
export const keptFor = (hours) => (hours > 48 ? `${Math.round(hours / 24)} days` : `${hours} hours`);

// "20 minutes", or "2 hours" for a round number of hours from two up.
export function minutesWords(minutes) {
  return minutes >= 120 && minutes % 60 === 0 ? `${minutes / 60} hours` : `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}

// What a paid plan's card says, from the plan's own numbers: on the pricing page and in the plans pop-up. The minutes are
// said first and in bold; the rest is the ticked list.
export const planMinutes = (plan) => (plan.minutesPerMonth ? `${plan.minutesPerMonth} minutes of long video a month` : null);
export const planFeatures = (plan) =>
  [
    `Videos up to ${minutesWords(plan.maxVideoMinutes)}`,
    plan.shortsText,
    plan.watermark ? "Our logo on your shorts" : "No logo on your shorts",
    `Kept for ${keptFor(plan.keepHours)}`,
  ].filter(Boolean);

// The plans this person can move up to: the ones on the pricing page that cost more than theirs.
export const offersFor = (plans, current) => plans.filter((plan) => plan.listed && plan.id !== TRIAL && plan.price > current.price);

// Nothing left: the trial's video is used, or this month's minutes are.
export const usedUp = ({ videosLeft, minutesLeft }) => videosLeft === 0 || (minutesLeft !== null && minutesLeft < 1);

// Is this message one of whyNot's refusals below? Then a bigger plan is the way on, so an Upgrade button is shown with it.
export const isPlanRefusal = (message) => /used your free trial|used all your minutes|plan, videos can be up to|^On the free trial|left this month, and/.test(message);

// Why this account may not add a video of this length, as a plain sentence, or null when it may. Without `seconds` (the
// length is not known yet) it only says whether anything at all may be added.
export function whyNot(account, seconds) {
  if (!account) return null;
  const { plan, videosLeft, minutesLeft } = account;
  if (videosLeft === 0) return "You've used your free trial. Upgrade to keep making shorts.";
  if (minutesLeft !== null && minutesLeft < 1) return "You've used all your minutes for this month.";
  if (!(seconds > 0)) return null;

  const length = Math.ceil(Math.round(seconds) / 60);
  if (Math.round(seconds) > plan.maxVideoMinutes * 60) {
    const where = plan.id === TRIAL ? "the free trial" : `the ${plan.name} plan`;
    return `On ${where}, videos can be up to ${minutesWords(plan.maxVideoMinutes)}. This one is ${minutesWords(length)}.`;
  }
  if (minutesLeft !== null && Math.round(seconds) > minutesLeft * 60) {
    return `You have ${minutesWords(Math.floor(minutesLeft))} left this month, and this video is ${minutesWords(length)}.`;
  }
  return null;
}

// What is left, in words: in the sidebar and on the Settings page. "left" is said only once something has been used, so an
// untouched plan does not sound half spent.
export function leftWords({ plan, videosLeft, minutesLeft }) {
  if (videosLeft !== null) {
    if (videosLeft === 0) return "used up";
    if (videosLeft !== plan.videosEver) return `${videosLeft} of ${plan.videosEver} videos left`;
    return `${videosLeft} free ${videosLeft === 1 ? "video" : "videos"}`;
  }
  if (minutesLeft === null) return "no limits";
  if (minutesLeft === plan.minutesPerMonth) return `${plan.minutesPerMonth} min this month`;
  return `${Math.floor(minutesLeft)} of ${plan.minutesPerMonth} min left`;
}

// The one line in the sidebar.
export const leftLine = (account) => `${account.plan.name} · ${leftWords(account)}`;
