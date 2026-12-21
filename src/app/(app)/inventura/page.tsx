import { besedila } from "@/lib/jezik";
import { zahtevajPravico } from "@/lib/seja";
import { podatki } from "@/lib/podatki";
import { vJeziku } from "@/lib/prevod-streznik";
import { zalogaSurovinZdaj, zalogaZdaj } from "@/lib/zaloga-streznik";
import { izpisKolicine } from "@/lib/seznam-surovin";
import { vOklepaju } from "@/lib/pakiranje";
import { ObrazecInventure, type Skupina } from "./obrazec";

// Mesečna inventura: surovine, embalaža, nalepke in (po želji) izdelki.
export default async function Inventura() {
  const B = await besedila();
  await zahtevajPravico("ureja_zalogo", "/inventura");
  const [surovine, stanje, izdelki] = await Promise.all([
    (await podatki()).seznamSurovin(),
    zalogaSurovinZdaj(),
    zalogaZdaj(vJeziku),
  ]);
  const skupine: Skupina[] = (["surovina", "embalaza", "nalepka"] as const).map((vrsta) => ({
    ime: B.zaloga.vrsteSurovin[vrsta],
    vrstice: surovine
      .filter((s) => s.aktivna && s.vrsta === vrsta)
      .map((s) => {
        const n = stanje.get(s.id);
        return {
          id: s.id,
          ime: s.ime,
          opis: n === undefined ? B.zaloga.niStanja : B.zaloga.izracun(izpisKolicine(n, s.enota)),
          enota: s.enota === "g" ? "kg" : "kos",
        };
      }),
  }));

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.zaloga.inventura}</h1>
      <ObrazecInventure
        skupine={skupine.filter((s) => s.vrstice.length)}
        izdelki={izdelki.map((i) => ({ id: i.kljuc, ime: `${i.recept} · ${i.embalaza}`, opis: B.zaloga.izracun(`${i.stanje}${vOklepaju(i.stanje, { vSkatli: i.vSkatli, vVrecki: i.vVrecki }, B.skatle)}`), enota: "kos", vSkatli: i.vSkatli, vVrecki: i.vVrecki, stanje: i.stanje }))}
      />
    </section>
  );
}
