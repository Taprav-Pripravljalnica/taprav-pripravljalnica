import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { Urejevalnik } from "../urejevalnik";

export default async function NovRecept() {
  const B = await besedila();
  await zahtevajAdmina();
  const p = await podatki();
  const surovine = await p.seznamSurovin();
  const vloge = (await p.seznamVlog()).filter((v) => v.aktivna);
  const vsi = await p.seznamReceptov();
  const edinstvene = (xs: (string | null)[]) => [...new Set(xs.map((x) => x?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "sl"));
  const predlogi = { kategorije: edinstvene(vsi.map((r) => r.kategorija)), shranjevanje: edinstvene(vsi.map((r) => r.shranjevanje)) };
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.urejevalnik.nov}</h1>
      <Urejevalnik recept={null} surovine={surovine} vloge={vloge} oprema={await p.seznamOpreme()} predlogi={predlogi} />
    </section>
  );
}
