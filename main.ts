// Cutest Kitten Picture Showdown entry.
//
// Writes the shipped kitten picture (assets/kitten.png) to the path the
// competition gate reads: /output/entry.png.
//
// Gate (from the kit): /output/entry.png must be a whole PNG or JPEG,
// at most 1 MiB (1,048,576 bytes) and at most 1024 x 1024 pixels.
// The shipped asset is a true-colour PNG, 896 x 896, 1,012,993 bytes,
// so a byte-for-byte copy passes the gate and is identical on every run.
//
// Zero dependencies: only node:fs / node:path / node:url builtins.

import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 1_048_576; // 1 MiB gate cap
const MAX_DIMENSION = 1024; // gate cap for width and height

// The asset ships beside main.ts; fall back to the working directory
// in case the runner copies the entrypoint elsewhere.
const assetCandidates = [
  fileURLToPath(new URL("./assets/kitten.png", import.meta.url)),
  join(process.cwd(), "assets", "kitten.png"),
];
const assetPath = assetCandidates.find((p) => existsSync(p));
if (!assetPath) {
  throw new Error(`assets/kitten.png not found (looked in: ${assetCandidates.join(", ")})`);
}
const outputPath = process.env.OUTPUT_PATH ?? "/output/entry.png";

function checkPng(bytes: Buffer): { width: number; height: number } {
  const signature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length < 24 || signature.some((b, i) => bytes[i] !== b)) {
    throw new Error("assets/kitten.png is not a PNG file");
  }
  // IHDR is the first chunk: width and height are big-endian uint32
  // at byte offsets 16 and 20.
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  if (bytes.length > MAX_BYTES) {
    throw new Error(`kitten.png is ${bytes.length} bytes, over the ${MAX_BYTES} byte gate cap`);
  }
  if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
    throw new Error(`kitten.png is ${width}x${height}, over the ${MAX_DIMENSION}px gate cap`);
  }
  return { width, height };
}

const asset = readFileSync(assetPath);
const { width, height } = checkPng(asset);

// Write via a temp file in the same directory, then rename, so the
// gate never sees a half-written entry.png.
mkdirSync(dirname(outputPath), { recursive: true });
const tempPath = `${outputPath}.tmp`;
copyFileSync(assetPath, tempPath);
renameSync(tempPath, outputPath);

// Post-write verification: the file on disk must be the same whole,
// in-caps PNG as the shipped asset.
const written = readFileSync(outputPath);
checkPng(written);
if (written.length !== asset.length || statSync(outputPath).size !== asset.length) {
  throw new Error(`output is ${written.length} bytes, expected ${asset.length}`);
}

console.log(`wrote ${outputPath}: ${width}x${height} PNG, ${asset.length} bytes`);
