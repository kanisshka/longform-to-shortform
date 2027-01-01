import path from "node:path";
import { loadOrt, MODEL_SIZE } from "./faceModel.js";

/*
  Whether an eye is open, with a tiny free model (open-closed-eye-0001 from OpenCV's / OpenVINO's model collection, Apache 2.0
  licence, 45 KB, about 96% right on the pictures it was made with). The model file is models/open_closed_eye.onnx. It takes a 32 x 32 picture of one eye.
  The cover page uses it so that it never shows a face with shut eyes.
*/
const MODEL_PATH = path.join(process.cwd(), "models", "open_closed_eye.onnx");
const SIDE = 32;
// The squares cut around an eye, as shares of the face's width. One crop alone misses shut eyes; the average of several, each also
// mirrored, caught every one on the real shorts it was tried on.
const EYE_SHARES = [0.3, 0.36, 0.42];

let sessionPromise = null;

function getSession() {
  // One thread is plenty for so small a model. More of them would get in the face model's way and slow both down.
  sessionPromise ??= loadOrt().then((ort) => ort.InferenceSession.create(MODEL_PATH, { intraOpNumThreads: 1, interOpNumThreads: 1 })).catch((error) => {
    sessionPromise = null;
    throw new Error("The eye model could not be loaded. Check that models/open_closed_eye.onnx exists.", { cause: error });
  });
  return sessionPromise;
}

// How sure the model is (0 to 1) that the eye at `point` is shut, from one square of `side` pixels, read left to right or mirrored.
// `bgr` is the face model's square picture.
async function eyeShut(session, bgr, point, side, mirrored) {
  const input = new Float32Array(3 * SIDE * SIDE);
  const clamp = (value) => Math.min(Math.max(value, 0), MODEL_SIZE - 1);
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      // the four pixels around the wanted spot, mixed by how near each is
      const fromX = clamp(point.x + (((mirrored ? SIDE - 1 - x : x) + 0.5) / SIDE - 0.5) * side);
      const fromY = clamp(point.y + ((y + 0.5) / SIDE - 0.5) * side);
      const left = Math.floor(fromX);
      const top = Math.floor(fromY);
      const right = clamp(left + 1);
      const bottom = clamp(top + 1);
      const across = fromX - left;
      const down = fromY - top;
      for (let colour = 0; colour < 3; colour++) {
        const at = (column, row) => bgr[(row * MODEL_SIZE + column) * 3 + colour];
        const value = (at(left, top) * (1 - across) + at(right, top) * across) * (1 - down) + (at(left, bottom) * (1 - across) + at(right, bottom) * across) * down;
        input[colour * SIDE * SIDE + y * SIDE + x] = (value - 127) / 255;
      }
    }
  }
  const ort = await loadOrt();
  const output = await session.run({ [session.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, SIDE, SIDE]) });
  return output[session.outputNames[0]].data[0]; // the first number is "shut" (the model's readme lists them the other way round)
}

/*
  How open a face's eyes are, 0 (shut) to 1 (open): the more shut of the two eyes counts. `face` is a box from findFaces with
  `eyePoints`. 1 when the model found no eyes to look at.
*/
export async function eyesOpen(bgr, face) {
  if (!face.eyePoints) return 1;
  const session = await getSession();
  let worst = 0;
  for (const point of face.eyePoints) {
    let sum = 0;
    for (const share of EYE_SHARES) {
      for (const mirrored of [false, true]) sum += await eyeShut(session, bgr, point, face.width * share, mirrored);
    }
    worst = Math.max(worst, sum / (EYE_SHARES.length * 2));
  }
  return 1 - worst;
}
