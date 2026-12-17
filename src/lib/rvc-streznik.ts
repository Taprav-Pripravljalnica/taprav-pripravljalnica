import "server-only";
import { podatki } from "@/lib/podatki";
import type { StanjeRvc, Uporabnik } from "@/lib/podatki/tipi";
import { dodajCenoSurovine } from "@/lib/cene-streznik";
import { enostavno } from "@/lib/iskanje";
import { enotaUstreza, najdiSurovino, pripraviRvc } from "@/lib/rvc";

// Predlogi iz tabele RVC vsebujejo nabavne cene, zato jih vidi in potrjuje samo admin.
// Nič se ne uporabi brez potrditve: cena gre prek obstoječega vnosa cene surovine (stare ostanejo).

export class NapakaRvc extends Error {}

function samoAdmin(u: Uporabnik) {
  if (u.vloga !== "admin") throw new NapakaRvc("To lahko naredi samo admin.");
}

export interface PovzetekRvc {
  vrsta: "normativ" | "cena";
  predlogov: number;
  novi: number;
  spremenjeni: number;
  enaki: number;
  napake: string[];
}

export async function uvoziRvc(u: Uporabnik, besedilo: string, zapisi: boolean): Promise<PovzetekRvc> {
  samoAdmin(u);
  const r = pripraviRvc(besedilo);
  if (!r.vrsta || r.predlogi.length === 0) throw new NapakaRvc(r.napake[0] ?? "V datoteki ni podatkov.");
  const p = await podatki();
  const stare = new Map((await p.seznamRvc()).map((x) => [x.kljuc, x]));
  const povzetek = { novi: 0, spremenjeni: 0, enaki: 0 };
  for (const n of r.predlogi) {
    const s = stare.get(n.kljuc);
    if (!s) povzetek.novi++;
    else if (Math.abs(s.vrednost - n.vrednost) < 1e-9 && s.enota === n.enota) povzetek.enaki++;
    else povzetek.spremenjeni++;
  }
  if (zapisi) {
    if (r.napake.length) throw new NapakaRvc("Datoteka ima napake; popravi jih in poskusi znova.");
    await p.uvoziRvc(r.predlogi, u.id);
  }
  return { vrsta: r.vrsta, predlogov: r.predlogi.length, ...povzetek, napake: r.napake.slice(0, 20) };
}

export interface CenaRvc {
  kljuc: string;
  ime: string;
  dobavitelj: string | null;
  cena: number; // € na kg ali kos
  enota: string;
  stanje: StanjeRvc;
  surovinaId: string | null;
  surovinaIme: string | null;
  natancno: boolean;
  enotaUstreza: boolean;
  trenutna: number | null; // € na kg ali kos
}

export interface NormativRvc {
  izdelek: string;
  vir: string;
  kljuci: string[];
  stanje: StanjeRvc; // »čaka«, če je kakšna vrstica še neodločena
  sestavine: { ime: string; kolicina: number; enota: string }[];
  recept: string | null;
}

export interface PodatkiRvc {
  cene: CenaRvc[];
  normativi: NormativRvc[];
  surovine: { id: string; ime: string; enota: "g" | "kos" }[];
}

export async function podatkiRvc(u: Uporabnik): Promise<PodatkiRvc> {
  samoAdmin(u);
  const p = await podatki();
  const [predlogi, surovine, cene, recepti] = await Promise.all([p.seznamRvc(), p.seznamSurovin(), p.ceneSurovin(), p.seznamReceptov()]);
  const trenutne = new Map<string, number>();
  for (const c of cene) if (!trenutne.has(c.surovinaId)) trenutne.set(c.surovinaId, c.cenaNaEnoto);
  const imenaReceptov = new Map(recepti.map((r) => [enostavno(r.ime), r.ime]));
  const skupine = new Map<string, NormativRvc>();
  const izpis: CenaRvc[] = [];
  for (const x of predlogi) {
    if (x.vrsta === "cena") {
      const z = najdiSurovino(x.ime, surovine);
      const trenutna = z ? trenutne.get(z.surovina.id) : undefined;
      izpis.push({
        kljuc: x.kljuc,
        ime: x.ime,
        dobavitelj: x.dobavitelj,
        cena: x.vrednost,
        enota: x.enota,
        stanje: x.stanje,
        surovinaId: z?.surovina.id ?? null,
        surovinaIme: z?.surovina.ime ?? null,
        natancno: z?.natancno ?? false,
        enotaUstreza: z ? enotaUstreza(z.surovina, x.enota) : false,
        trenutna: trenutna === undefined ? null : z!.surovina.enota === "g" ? trenutna * 1000 : trenutna,
      });
    } else {
      const k = `${x.vir}|${x.ime}`;
      const g = skupine.get(k) ?? { izdelek: x.ime, vir: x.vir, kljuci: [], stanje: "potrjeno" as StanjeRvc, sestavine: [], recept: imenaReceptov.get(enostavno(x.ime)) ?? null };
      g.kljuci.push(x.kljuc);
      g.sestavine.push({ ime: x.sestavina ?? "", kolicina: x.vrednost, enota: x.enota });
      if (x.stanje === "caka") g.stanje = "caka";
      else if (x.stanje === "zavrnjeno" && g.stanje === "potrjeno") g.stanje = "zavrnjeno";
      skupine.set(k, g);
    }
  }
  return {
    cene: izpis,
    normativi: [...skupine.values()],
    surovine: surovine.filter((s) => s.aktivna).map((s) => ({ id: s.id, ime: s.ime, enota: s.enota })),
  };
}

/** Potrdi ceno iz RVC: nov vnos cene izbrane surovine (cena na kg ali kos), nato se predlog označi kot potrjen. */
export async function potrdiCenoRvc(u: Uporabnik, kljuc: string, surovinaId: string) {
  samoAdmin(u);
  const p = await podatki();
  const predlog = (await p.seznamRvc()).find((x) => x.kljuc === kljuc && x.vrsta === "cena");
  const s = (await p.seznamSurovin()).find((x) => x.id === surovinaId);
  if (!predlog || !s) throw new NapakaRvc("Predlog ali surovina ne obstaja.");
  if (!enotaUstreza(s, predlog.enota)) throw new NapakaRvc(`Enota (${predlog.enota}) ne ustreza surovini (${s.enota === "g" ? "kg" : "kos"}).`);
  await dodajCenoSurovine(u, surovinaId, { cena: predlog.vrednost, dobavitelj: predlog.dobavitelj });
  await p.odlociRvc([kljuc], "potrjeno", u.id);
}

export async function odlociRvc(u: Uporabnik, kljuci: string[], stanje: "potrjeno" | "zavrnjeno") {
  samoAdmin(u);
  if (!Array.isArray(kljuci) || kljuci.length === 0 || kljuci.length > 500) throw new NapakaRvc("Ni predlogov za odločitev.");
  await (await podatki()).odlociRvc(kljuci, stanje, u.id);
}
