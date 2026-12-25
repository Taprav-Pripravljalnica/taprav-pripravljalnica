import { writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { preberiKljuc, veljavenKljuc } from "./kljuc.mjs";

it("ključ za kopijo: brez datoteke null, iz datoteke prebran, neveljaven zavrnjen", () => {
  const pot = join(tmpdir(), `kljuc-${process.pid}`);
  expect(preberiKljuc(pot)).toBe(null);
  const k = `sbp_${"a".repeat(40)}`;
  writeFileSync(pot, `SUPABASE_ACCESS_TOKEN=${k}\r\n`);
  expect(preberiKljuc(pot)).toBe(k);
  rmSync(pot);
  expect(veljavenKljuc(k)).toBe(true);
  expect(veljavenKljuc("geslo123")).toBe(false);
});
