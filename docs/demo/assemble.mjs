// Assembles the already-captured frames + narration into the final mp4.
// Separate from the recorder so a muxing failure doesn't cost another 5-minute
// capture pass.
import { spawn } from "node:child_process";
import { writeFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { SCENES } from "./narration.mjs";

const FFMPEG = "C:/Program Files/Softdeluxe/Free Download Manager/ffmpeg.exe";
const OUT = resolve("C:/Users/HP/Documents/demo-build");
const FPS = 12;

function wavDuration(file) {
  const b = readFileSync(file);
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WAVE") {
    throw new Error(`not a RIFF/WAVE file: ${file}`);
  }
  let byteRate = 0;
  let dataSize = 0;
  let i = 12;
  while (i + 8 <= b.length) {
    const id = b.toString("ascii", i, i + 4);
    const size = b.readUInt32LE(i + 4);
    if (id === "fmt ") byteRate = b.readUInt32LE(i + 8 + 8);
    if (id === "data") {
      dataSize = size;
      break;
    }
    i += 8 + size + (size % 2);
  }
  if (!byteRate || !dataSize) throw new Error(`could not measure ${file}`);
  return dataSize / byteRate;
}

function run(args) {
  return new Promise((res, rej) => {
    const p = spawn(FFMPEG, args);
    let e = "";
    p.stderr.on("data", (d) => (e += d));
    p.on("exit", (c) => (c === 0 ? res(e) : rej(new Error(e.slice(-1200)))));
  });
}

async function main() {
  // ffmpeg resolves concat entries relative to the LIST file, not the CWD, so
  // these must be absolute with forward slashes.
  const entries = SCENES.map((s) => {
    const f = resolve(OUT, "audio", `${s.id}.wav`);
    if (!existsSync(f)) throw new Error(`missing narration: ${f}`);
    return `file '${f.replace(/\\/g, "/")}'`;
  });
  writeFileSync(resolve(OUT, "audio", "list.txt"), entries.join("\n") + "\n");

  const expected = SCENES.reduce((a, s) => a + wavDuration(resolve(OUT, "audio", `${s.id}.wav`)), 0);
  console.log(`[assemble] narration total: ${expected.toFixed(1)}s`);

  await run([
    "-y", "-f", "concat", "-safe", "0",
    "-i", resolve(OUT, "audio", "list.txt"),
    "-c", "copy", resolve(OUT, "narration.wav"),
  ]);
  console.log(`[assemble] narration.wav ${(statSync(resolve(OUT, "narration.wav")).size / 1048576).toFixed(2)} MB`);

  const frames = (await import("node:fs")).readdirSync(resolve(OUT, "frames")).filter((f) => f.endsWith(".jpg")).length;
  console.log(`[assemble] ${frames} frames @ ${FPS}fps = ${(frames / FPS).toFixed(1)}s`);

  const outFile = resolve(OUT, "waypoint-demo.mp4");
  await run([
    "-y",
    "-framerate", String(FPS), "-i", resolve(OUT, "frames", "f%05d.jpg"),
    "-i", resolve(OUT, "narration.wav"),
    "-c:v", "mpeg4", "-q:v", "3", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "128k",
    "-movflags", "+faststart", "-shortest",
    outFile,
  ]);
  console.log(`[assemble] done -> ${outFile} (${(statSync(outFile).size / 1048576).toFixed(2)} MB)`);
}

main().catch((e) => {
  console.error("[assemble] FAILED:", e.message);
  process.exit(1);
});
