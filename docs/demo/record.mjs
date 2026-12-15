// Records a narrated 3-minute demo. Timing is driven by the synthesized audio:
// every scene is held for its own narration's duration, so audio and video
// cannot drift. Frames come from a headless Chrome over raw CDP.
import { spawn } from "node:child_process";
import { writeFileSync, mkdirSync, rmSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { SCENES } from "./narration.mjs";

const FFMPEG = "C:/Program Files/Softdeluxe/Free Download Manager/ffmpeg.exe";
const CHROME = "C:/Program Files/Google/Chrome/Application/chrome.exe";
const BASE = "https://waypoint-78.vercel.app";
const OUT = resolve("C:/Users/HP/Documents/demo-build");
const W = 1440;
const H = 810;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- narration ----------
async function speak(text, file) {
  const ps = `
Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.SelectVoice('Microsoft David Desktop')
$s.Rate = 0
$s.SetOutputToWaveFile('${file.replace(/'/g, "''")}')
$s.Speak([Console]::In.ReadToEnd())
$s.Dispose()
`;
  return new Promise((res, rej) => {
    const p = spawn("powershell", ["-NoProfile", "-NonInteractive", "-Command", ps], {
      stdio: ["pipe", "pipe", "pipe"],
    });
    let err = "";
    p.stderr.on("data", (d) => (err += d));
    p.on("exit", (c) => (c === 0 ? res() : rej(new Error(err))));
    p.stdin.end(text);
  });
}

// WAV is a chunk list, not a fixed header: SAPI writes an 18-byte (WAVEFORMATEX)
// fmt chunk, which shifts `data` two bytes past the canonical offset. Walking the
// chunks is the only parse that survives that.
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
    if (id === "fmt ") byteRate = b.readUInt32LE(i + 8 + 8); // after tag/chan/rate
    if (id === "data") {
      dataSize = size;
      break;
    }
    i += 8 + size + (size % 2);
  }
  if (!byteRate || !dataSize) throw new Error(`could not measure ${file}`);
  return dataSize / byteRate;
}


// ---------- CDP ----------
class Cdp {
  #ws;
  #id = 0;
  #pending = new Map();
  #handlers = new Map();
  constructor(ws) {
    this.#ws = ws;
    ws.addEventListener("message", (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.#pending.has(m.id)) {
        const { resolve: r, reject: j } = this.#pending.get(m.id);
        this.#pending.delete(m.id);
        m.error ? j(new Error(m.error.message)) : r(m.result);
      } else if (m.method && this.#handlers.has(m.method)) {
        for (const h of this.#handlers.get(m.method)) h(m.params);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.#id;
    this.#ws.send(JSON.stringify({ id, method, params }));
    return new Promise((r, j) => this.#pending.set(id, { resolve: r, reject: j }));
  }
  static async connect(url) {
    const ws = new WebSocket(url);
    await new Promise((r, j) => {
      ws.addEventListener("open", r, { once: true });
      ws.addEventListener("error", () => j(new Error(`ws failed: ${url}`)), { once: true });
    });
    return new Cdp(ws);
  }
}

async function launchChrome() {
  const port = 9333;
  const profile = resolve(OUT, "chrome-profile");
  const chrome = spawn(
    CHROME,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      `--window-size=${W},${H}`,
      `--user-data-dir=${profile}`,
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      "--disable-extensions",
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--no-first-run",
      "--no-default-browser-check",
      "about:blank",
    ],
    { stdio: "ignore" },
  );
  for (let i = 0; i < 60; i++) {
    await sleep(500);
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === "page");
      if (page) return { chrome, cdp: await Cdp.connect(page.webSocketDebuggerUrl) };
    } catch {
      /* not up yet */
    }
  }
  throw new Error("Chrome did not expose a debugging port");
}

// ---------- frames ----------
const TERMINAL_CSS = `
  html,body{margin:0;height:100%;background:#0b0c0e;color:#e6e8eb;
    font:14px/1.65 "Cascadia Mono","Consolas",monospace;overflow:hidden}
  #bar{height:38px;display:flex;align-items:center;gap:8px;padding:0 14px;
    background:#141619;border-bottom:1px solid #24272b;font-size:12px;color:#8a9199}
  .dot{width:10px;height:10px;border-radius:50%}
  #cap{padding:24px 30px 0;font-size:11px;letter-spacing:.16em;
    text-transform:uppercase;color:#ffb224;font-weight:600}
  pre{margin:14px 0 0 30px;white-space:pre-wrap;word-break:break-word;
    font:13px/1.7 "Cascadia Mono","Consolas",monospace}
  .k{color:#ffb224}.d{color:#6f7883}
`;

function esc(s) {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
}

function terminalHtml(title, text) {
  const body = text
    .split("\n")
    .map((line) => {
      if (line.startsWith("$")) return `<span class="k">${esc(line)}</span>`;
      if (/^\s*#|#\s/.test(line)) return `<span class="d">${esc(line)}</span>`;
      return esc(line);
    })
    .join("\n");
  return `<!doctype html><meta charset="utf-8"><style>${TERMINAL_CSS}</style>
<div id="bar"><span class="dot" style="background:#ec6a5e"></span>
<span class="dot" style="background:#f4bf4f"></span>
<span class="dot" style="background:#61c454"></span>
<span style="margin-left:10px">zynorr@waypoint &#8212; node</span></div>
<div id="cap">${esc(title)}</div><pre>${body}</pre>`;
}

async function shoot(cdp) {
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "jpeg",
    quality: 92,
    captureBeyondViewport: false,
  });
  return Buffer.from(data, "base64");
}

async function navigate(cdp, url) {
  await cdp.send("Page.navigate", { url });
  await sleep(2600);
}

async function main() {
  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(resolve(OUT, "frames"), { recursive: true });
  mkdirSync(resolve(OUT, "audio"), { recursive: true });

  console.log("[demo] synthesizing narration...");
  const durations = [];
  for (const s of SCENES) {
    const wav = resolve(OUT, "audio", `${s.id}.wav`);
    await speak(s.narration, wav);
    const d = wavDuration(wav);
    durations.push(d);
    console.log(`  ${s.id} ${d.toFixed(1)}s  ${s.title}`);
  }
  const total = durations.reduce((a, b) => a + b, 0);
  console.log(`[demo] total narration ${total.toFixed(1)}s\n`);

  console.log("[demo] launching Chrome...");
  const { chrome, cdp } = await launchChrome();
  await cdp.send("Page.enable");
  await cdp.send("Runtime.enable");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width: W,
    height: H,
    deviceScaleFactor: 1,
    mobile: false,
  });

  const fps = 12;
  let frame = 0;
  let clock = 0;

  for (let i = 0; i < SCENES.length; i++) {
    const s = SCENES[i];
    const dur = durations[i];
    console.log(`[demo] ${s.id} ${s.title}  (${dur.toFixed(1)}s)`);

    if (s.kind === "terminal") {
      const text = readFileSync(resolve("C:/Users/HP/Documents", s.file), "utf8");
      const html = terminalHtml(s.title, text);
      await navigate(cdp, "data:text/html;charset=utf-8," + encodeURIComponent(html));
    } else {
      await navigate(cdp, BASE + s.path);
      if (s.click) {
        const { result } = await cdp.send("Runtime.evaluate", {
          expression: `(() => {
            const re = new RegExp(${JSON.stringify(s.click)});
            const els = [...document.querySelectorAll('button,a,[role=tab]')];
            const el = els.find(e => re.test((e.textContent||'').trim()));
            if (!el) return 'MISSING';
            el.click();
            return 'clicked: ' + el.textContent.trim();
          })()`,
          returnByValue: true,
        });
        console.log(`         ${result.value}`);
        if (result.value === "MISSING") throw new Error(`control not found: ${s.click}`);
        await sleep(900);
      }
    }
    await sleep(400);

    const frames = Math.max(2, Math.round(dur * fps));
    for (let f = 0; f < frames; f++) {
      const buf = await shoot(cdp);
      writeFileSync(resolve(OUT, "frames", `f${String(frame).padStart(5, "0")}.jpg`), buf);
      frame++;
      clock += 1 / fps;
      await sleep(1000 / fps);
    }
  }

  chrome.kill();
  console.log(`\n[demo] ${frame} frames, ${clock.toFixed(1)}s of video`);

  console.log("[demo] concatenating narration...");
  const list = SCENES.map((s) => `file 'audio/${s.id}.wav'`).join("\n");
  writeFileSync(resolve(OUT, "audio", "list.txt"), list);
  await new Promise((res, rej) => {
    const p = spawn(FFMPEG, [
      "-y", "-f", "concat", "-safe", "0",
      "-i", resolve(OUT, "audio", "list.txt"),
      "-c", "copy", resolve(OUT, "narration.wav"),
    ]);
    let e = "";
    p.stderr.on("data", (d) => (e += d));
    p.on("exit", (c) => (c === 0 ? res() : rej(new Error(e.slice(-800)))));
  });

  console.log("[demo] encoding mp4...");
  const outFile = resolve(OUT, "waypoint-demo.mp4");
  await new Promise((res, rej) => {
    const p = spawn(FFMPEG, [
      "-y",
      "-framerate", String(fps), "-i", resolve(OUT, "frames", "f%05d.jpg"),
      "-i", resolve(OUT, "narration.wav"),
      "-c:v", "mpeg4", "-q:v", "3", "-pix_fmt", "yuv420p",
      "-c:a", "aac", "-b:a", "128k",
      "-movflags", "+faststart", "-shortest",
      outFile,
    ]);
    let e = "";
    p.stderr.on("data", (d) => (e += d));
    p.on("exit", (c) => (c === 0 ? res() : rej(new Error(e.slice(-800)))));
  });

  console.log(`[demo] done -> ${outFile}`);
}

main().catch((e) => {
  console.error("[demo] FAILED:", e.message);
  process.exit(1);
});

