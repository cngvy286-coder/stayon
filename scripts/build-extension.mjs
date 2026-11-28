/**
 * Build the STAYON Focus Chrome extension into extension/dist (load it with "Load unpacked").
 *
 *   npm run build:extension
 *
 * Reads NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY from the environment or
 * .env.local (publishable key only — never a secret key) and STAYON_APP_URL (default: the Vercel app).
 */
import { build } from "esbuild";
import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";

const root = path.resolve(import.meta.dirname, "..");
const src = path.join(root, "extension");
const out = path.join(src, "dist");

async function loadEnv() {
  const file = path.join(root, ".env.local");
  if (!existsSync(file)) return;
  for (const line of (await readFile(file, "utf8")).split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
  }
}

// --- Icons: a brand-coloured rounded square with a white "focus" ring, drawn into PNGs. ------

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(buffer) {
  let c = 0xffffffff;
  for (const byte of buffer) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}
function iconPng(size) {
  const brand = [0x50, 0x48, 0xe5];
  const radius = size * 0.22;
  const center = (size - 1) / 2;
  const rows = [];
  for (let y = 0; y < size; y++) {
    const row = [0]; // filter byte
    for (let x = 0; x < size; x++) {
      // Rounded-square mask.
      const dx = Math.max(Math.abs(x - center) - (center - radius), 0);
      const dy = Math.max(Math.abs(y - center) - (center - radius), 0);
      const inside = Math.hypot(dx, dy) <= radius;
      // White ring + dot (a target), proportional to the size.
      const d = Math.hypot(x - center, y - center);
      const ring = Math.abs(d - size * 0.27) <= size * 0.06;
      const dot = d <= size * 0.1;
      if (!inside) row.push(0, 0, 0, 0);
      else if (ring || dot) row.push(255, 255, 255, 255);
      else row.push(...brand, 255);
    }
    rows.push(Buffer.from(row));
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 6, 0, 0, 0], 8); // 8-bit RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.concat(rows))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// --- Build -------------------------------------------------------------------------------------

await loadEnv();
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const appUrl = process.env.STAYON_APP_URL ?? "https://stayon-vert.vercel.app";

if (!supabaseUrl || !supabaseKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (.env.local).",
  );
  process.exit(1);
}
if (supabaseKey.startsWith("sb_secret_")) {
  console.error("Refusing to build: the Supabase key is a SECRET key. Use the publishable key.");
  process.exit(1);
}

await rm(out, { recursive: true, force: true });
await mkdir(path.join(out, "icons"), { recursive: true });

await build({
  entryPoints: {
    background: path.join(src, "src/background.ts"),
    popup: path.join(src, "src/popup.ts"),
    blocked: path.join(src, "src/blocked.ts"),
    content: path.join(src, "src/content.ts"),
  },
  outdir: out,
  bundle: true,
  format: "iife",
  target: "chrome116",
  tsconfig: path.join(root, "tsconfig.json"), // resolves the "@/..." alias to shared web code
  define: {
    "process.env.STAYON_SUPABASE_URL": JSON.stringify(supabaseUrl),
    "process.env.STAYON_SUPABASE_KEY": JSON.stringify(supabaseKey),
    "process.env.STAYON_APP_URL": JSON.stringify(appUrl),
  },
  logLevel: "warning",
});

// The content script runs only on the STAYON site (and localhost for development); it relays
// "rules changed" from the page so the extension syncs instantly.
const manifest = JSON.parse(await readFile(path.join(src, "manifest.json"), "utf8"));
manifest.content_scripts = [
  {
    matches: [`${new URL(appUrl).origin}/*`, "http://localhost/*"],
    js: ["content.js"],
    run_at: "document_start",
  },
];
await writeFile(
  path.join(out, "manifest.json"),
  `${JSON.stringify(manifest, null, 2)}
`,
);

for (const file of ["popup.html", "blocked.html", "styles.css"]) {
  await copyFile(path.join(src, file), path.join(out, file));
}
for (const size of [16, 48, 128]) {
  await writeFile(path.join(out, `icons/icon${size}.png`), iconPng(size));
}

console.log(`STAYON Focus built into ${path.relative(root, out)} (app: ${appUrl})`);
