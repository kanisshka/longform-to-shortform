/*
  How shaky is a planned camera path? Two numbers, both for the sideways movement of the window (up and down is measured the same way):

  - travel: how far the window moves in total, in window widths per second. A camera that holds still
    and glides only when the speaker really moves has a low number. A camera that twitches with every
    small wobble of the face has a high one.
  - turns: how often the window changes direction, per minute (a swing under 0.5% of the window does not count). Real following has few turns (the speaker
    leans one way, then back). A shaky camera turns many times a minute.

  A jump of more than 20% of the window between two positions is a cut to another shot, made on purpose,
  so it is left out of both numbers.

  Only numbers go in and out here, so it is easy to test. `keyframes` are { t, x, y }, `cropWidth`/`cropHeight`
  are the window's size in the same pixels.
*/
export function measureShakiness(keyframes, cropWidth, cropHeight = cropWidth) {
  const seconds = keyframes.length > 1 ? keyframes.at(-1).t - keyframes[0].t : 0;
  if (seconds <= 0) return { seconds: 0, travelX: 0, travelY: 0, turnsX: 0, turnsY: 0 };

  const sideways = movement(keyframes.map((key) => key.x), CUT_SHARE * cropWidth, MIN_SWING_SHARE * cropWidth);
  const vertical = movement(keyframes.map((key) => key.y), CUT_SHARE * cropHeight, MIN_SWING_SHARE * cropHeight);
  return {
    seconds,
    travelX: round(sideways.distance / cropWidth / seconds),
    travelY: round(vertical.distance / cropHeight / seconds),
    turnsX: round((sideways.turns * 60) / seconds),
    turnsY: round((vertical.turns * 60) / seconds),
  };
}

const CUT_SHARE = 0.2;
const MIN_SWING_SHARE = 0.005;

// Total distance, and the number of turns. A turn only counts when the window has gone back by at least
// `minSwing`, so a drift of a fraction of a pixel (which nobody can see) is not called a shake.
function movement(values, cutSize, minSwing) {
  let distance = 0;
  let turns = 0;
  let direction = 0; // 1 = moving up in numbers, -1 = down, 0 = not yet known
  let extreme = values[0]; // the furthest point reached in the current direction
  for (let i = 1; i < values.length; i++) {
    const step = values[i] - values[i - 1];
    if (Math.abs(step) > cutSize) { // a cut, not a movement
      direction = 0;
      extreme = values[i];
      continue;
    }
    distance += Math.abs(step);

    if (direction === 0) {
      if (Math.abs(values[i] - extreme) >= minSwing) direction = Math.sign(values[i] - extreme);
      if (direction !== 0) extreme = values[i];
    } else if (direction * (values[i] - extreme) > 0) {
      extreme = values[i]; // still going the same way
    } else if (direction * (extreme - values[i]) >= minSwing) {
      turns++;
      direction = -direction;
      extreme = values[i];
    }
  }
  return { distance, turns };
}

const round = (number) => Math.round(number * 1000) / 1000;
