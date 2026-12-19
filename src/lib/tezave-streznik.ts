import "server-only";
import { podatki } from "@/lib/podatki";
import type { Uporabnik } from "@/lib/podatki/tipi";

// Gumb »Javi težavo«: sprejme, kar pošlje brskalnik, in shrani samo preverjena in skrajšana polja.

const niz = (x: unknown, najvec: number) => (typeof x === "string" ? x.trim().slice(0, najvec) : "");

/** Gumb vidi vsak prijavljen, dokler ga admin ne izklopi. */
export async function smeJavitiTezavo(u: Uporabnik | null): Promise<boolean> {
  return !!u && (await (await podatki()).nastavitve()).javiTezavo !== false;
}

/** false = neveljavno ali izklopljeno; nič ni zapisano. */
export async function javiTezavo(u: Uporabnik, v: unknown): Promise<boolean> {
  if (!v || typeof v !== "object") return false;
  const x = v as Record<string, unknown>;
  const opis = niz(x.opis, 2000);
  if (!opis || !(await smeJavitiTezavo(u))) return false;
  const zaslon = niz(x.zaslon, 300);
  await (await podatki()).dodajTezavo({
    uporabnikId: u.id,
    opis,
    zaslon: zaslon.startsWith("/") ? zaslon : "/",
    element: niz(x.element, 300) || null,
    elementPot: niz(x.elementPot, 300) || null,
    naprava: niz(x.naprava, 300),
    velikost: niz(x.velikost, 20),
    jezik: u.jezik,
    razlicica: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "lokalno",
    napake: (Array.isArray(x.napake) ? x.napake : []).filter((n) => typeof n === "string").slice(-5).map((n) => n.slice(0, 300)),
  });
  return true;
}
