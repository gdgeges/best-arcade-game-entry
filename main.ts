// main.ts — EMBERKEEP's hand-in program (Node 22, standard library
// only). It copies game/ and screenshots/ from beside this file into
// the output directory and writes dossier.json there with the kit's
// buildDossier, under the scorer's caps. Run it locally before
// submitting: outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output —
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// If buildDossier refuses the entry, this program prints every cap
// violation it can find (not just the first) and exits nonzero.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

// The gate's caps, mirrored here so a refusal can be explained in full.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
mkdirSync(join(out, "screenshots"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

try {
  writeFileSync(join(out, "dossier.json"), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error("main.ts: no dossier.json written: " + err.message);
  for (const line of findViolations(out)) console.error("  " + line);
  process.exitCode = 1;
}

// Walks the copied tree and lists each breach of the caps above, so a
// refused entry can be fixed in one pass instead of one error at a time.
function findViolations(root: string): string[] {
  const problems: string[] = [];
  const gameDir = join(root, "game");
  let entries = 0;
  let bytes = 0;
  const walk = (dir: string, rel: string): void => {
    for (const item of readdirSync(dir, { withFileTypes: true })) {
      const path = rel === "" ? item.name : rel + "/" + item.name;
      entries += 1;
      if (Buffer.byteLength(path) > (caps.game_path_max_bytes ?? 1000)) {
        problems.push("game/" + path + ": path over 1000 bytes");
      }
      const full = join(dir, item.name);
      if (item.isDirectory()) walk(full, path);
      else if (item.isFile()) bytes += lstatSync(full).size;
      else problems.push("game/" + path + ": not a plain file or directory");
    }
  };
  if (existsSync(gameDir)) {
    walk(gameDir, "");
    if (entries > (caps.game_max_files ?? 993)) {
      problems.push("game/ holds " + entries + " entries (max " + (caps.game_max_files ?? 993) + ")");
    }
    if (bytes > (caps.game_max_bytes ?? 50331648)) {
      problems.push("game/ totals " + bytes + " bytes (max " + (caps.game_max_bytes ?? 50331648) + ")");
    }
    const indexPath = join(gameDir, "index.html");
    if (!existsSync(indexPath)) problems.push("game/index.html is missing");
    else if (lstatSync(indexPath).size > 1048576) problems.push("game/index.html is over 1 MiB");
  } else {
    problems.push("game/ is missing");
  }
  const shotsDir = join(root, "screenshots");
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith(".")).sort();
    const maxShots = caps.screenshots?.max ?? 4;
    const maxShotBytes = caps.screenshots?.max_bytes ?? 262144;
    if (shots.length > maxShots) problems.push("screenshots/ holds " + shots.length + " files (max " + maxShots + ")");
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > maxShotBytes) problems.push("screenshots/" + name + " is " + size + " bytes (max " + maxShotBytes + ")");
    }
  } else {
    problems.push("screenshots/ is missing");
  }
  return problems;
}
