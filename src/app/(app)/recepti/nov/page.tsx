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
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.urejevalnik.nov}</h1>
      <Urejevalnik recept={null} surovine={surovine} vloge={vloge} oprema={await p.seznamOpreme()} />
    </section>
  );
}
