import type { Podatki, Uporabnik } from "@/lib/podatki";
import { MAKS_NAPACNIH_PRIJAV } from "@/lib/podatki/vmesnik";

export type RezultatPrijave =
  | { uporabnik: Uporabnik }
  | { napaka: "napacen"; preostalo: number }
  | { napaka: "zaklenjeno"; zaklenjenoDo: string };

/** Poskus se rezervira, PREDEN se PIN preveri: med zaklepom se PIN sploh ne preverja. */
export async function preveriPrijavo(p: Podatki, kljuc: string, pin: string, zdaj = Date.now()): Promise<RezultatPrijave> {
  const r = await p.rezervirajPoskusPrijave(kljuc, zdaj);
  if (!r) {
    const do_ = (await p.prijavaZaklenjenaDo(kljuc, zdaj)) ?? new Date(zdaj + 1000).toISOString();
    return { napaka: "zaklenjeno", zaklenjenoDo: do_ };
  }
  const uporabnik = await p.uporabnikPoPinu(pin);
  if (uporabnik) {
    await p.pocistiPoskusePrijave(kljuc);
    return { uporabnik };
  }
  if (r.zaklenjenoDo) return { napaka: "zaklenjeno", zaklenjenoDo: r.zaklenjenoDo };
  return { napaka: "napacen", preostalo: Math.max(1, MAKS_NAPACNIH_PRIJAV - r.napacni) };
}
