import path from "node:path";

/*
  AI Reframe: finds faces in a picture with YuNet, a small face-detection model (MIT licence, from OpenCV).
  The model file is models/face_detection_yunet_2023mar.onnx; ONNX Runtime is the program that runs it, on the CPU.

  YuNet takes one 640 x 640 picture and answers, for a grid of positions at three sizes ("strides" 8, 16, 32),
  "is there a face here?" (cls and obj) and "where exactly?" (bbox). decodeFaces turns those answers into boxes.
*/
export const MODEL_SIZE = 640;
const MODEL_PATH = path.join(process.cwd(), "models", "face_detection_yunet_2023mar.onnx");
const STRIDES = [8, 16, 32];
const MIN_SCORE = 0.6; // below this, a "face" is probably not one
const MAX_OVERLAP = 0.3; // two boxes that overlap more than this are the same face

// ONNX Runtime is loaded when first used, never when a file is imported: the server must be able to start and show pages
// on a host that cannot run it (Cloudflare Workers).
let library = null;
export const loadOrt = async () => (library ??= await import("onnxruntime-node"));

let sessionPromise = null; // the model is loaded once and kept, because loading takes longer than using it

function getSession() {
  sessionPromise ??= loadOrt().then((ort) => ort.InferenceSession.create(MODEL_PATH)).catch((error) => {
    sessionPromise = null;
    throw new Error("The face detection model could not be loaded. Check that models/face_detection_yunet_2023mar.onnx exists.", { cause: error });
  });
  return sessionPromise;
}

/*
  `bgr` is one picture as raw bytes: MODEL_SIZE x MODEL_SIZE pixels, 3 bytes each (blue, green, red).
  Returns the faces as boxes { x, y, width, height, score } in the picture's own pixels, best first.
  Each face also has `eyes` and `mouth` { x, y }: the middle of the two eyes and of the two mouth corners, which the model finds too.
*/
export async function findFaces(bgr) {
  const session = await getSession();
  const ort = await loadOrt();

  // The model wants the colours as three separate layers (all blues, then all greens, then all reds).
  const pixels = MODEL_SIZE * MODEL_SIZE;
  const input = new Float32Array(3 * pixels);
  for (let i = 0; i < pixels; i++) {
    input[i] = bgr[i * 3];
    input[pixels + i] = bgr[i * 3 + 1];
    input[2 * pixels + i] = bgr[i * 3 + 2];
  }

  const output = await session.run({ input: new ort.Tensor("float32", input, [1, 3, MODEL_SIZE, MODEL_SIZE]) });
  return decodeFaces(Object.fromEntries(Object.entries(output).map(([name, tensor]) => [name, tensor.data])));
}

// Turns the model's raw answers into boxes (see above). `output` maps each answer's name to its numbers.
export function decodeFaces(output) {
  const found = [];
  for (const stride of STRIDES) {
    const cls = output[`cls_${stride}`];
    const obj = output[`obj_${stride}`];
    const bbox = output[`bbox_${stride}`];
    const kps = output[`kps_${stride}`]; // 5 points per face: right eye, left eye, nose, right and left mouth corner
    const columns = MODEL_SIZE / stride;

    for (let cell = 0; cell < cls.length; cell++) {
      const score = Math.sqrt(clamp01(cls[cell]) * clamp01(obj[cell]));
      if (score < MIN_SCORE) continue;

      const column = cell % columns;
      const row = Math.floor(cell / columns);
      const centerX = (column + bbox[cell * 4]) * stride;
      const centerY = (row + bbox[cell * 4 + 1]) * stride;
      const width = Math.exp(bbox[cell * 4 + 2]) * stride;
      const height = Math.exp(bbox[cell * 4 + 3]) * stride;
      const face = { x: centerX - width / 2, y: centerY - height / 2, width, height, score };
      if (kps) {
        // The point halfway between points number `first` and `second` of this face.
        const between = (first, second) => ({
          x: (column + (kps[cell * 10 + first * 2] + kps[cell * 10 + second * 2]) / 2) * stride,
          y: (row + (kps[cell * 10 + first * 2 + 1] + kps[cell * 10 + second * 2 + 1]) / 2) * stride,
        });
        face.eyes = between(0, 1);
        face.eyePoints = [between(0, 0), between(1, 1)]; // each eye on its own
        face.mouth = between(3, 4);
      }
      found.push(face);
    }
  }
  return removeDuplicates(found);
}

// The same face is found in several neighbouring cells. Keep the best box of each face.
function removeDuplicates(boxes) {
  const kept = [];
  for (const box of [...boxes].sort((a, b) => b.score - a.score)) {
    if (kept.every((other) => overlap(box, other) <= MAX_OVERLAP)) kept.push(box);
  }
  return kept;
}

// How much two boxes overlap, from 0 (not at all) to 1 (the same box).
function overlap(a, b) {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (width <= 0 || height <= 0) return 0;
  const shared = width * height;
  return shared / (a.width * a.height + b.width * b.height - shared);
}

const clamp01 = (value) => Math.min(Math.max(value, 0), 1);
