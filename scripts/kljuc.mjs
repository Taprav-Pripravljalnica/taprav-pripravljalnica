// Ključ Supabase za ta projekt: .env.supabase v korenu glavne mape (v .gitignore), neodvisno od prijave CLI.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const tu = dirname(fileURLToPath(import.meta.url));

/** Tudi iz delovne kopije (worktree) kaže na glavno mapo projekta. */
function glavnaMapa() {
  try {
    const git = execFileSync("git", ["rev-parse", "--git-common-dir"], { cwd: tu, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
    return dirname(resolve(tu, git));
  } catch {
    return resolve(tu, "..");
  }
}

export const DATOTEKA_KLJUCA = join(glavnaMapa(), ".env.supabase");
export const veljavenKljuc = (k) => /^sbp_[A-Za-z0-9_]{20,}$/.test(k);

/** Ključ iz datoteke ali null, če datoteke ni. */
export function preberiKljuc(pot = DATOTEKA_KLJUCA) {
  let t;
  try {
    t = readFileSync(pot, "utf8");
  } catch (e) {
    if (e.code === "ENOENT") return null;
    throw e;
  }
  return t.match(/^SUPABASE_ACCESS_TOKEN=["']?([^"'\r\n]+)/m)?.[1].trim() || null;
}
