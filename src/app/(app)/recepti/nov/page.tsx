import { B } from "@/lib/besedila";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { Urejevalnik } from "../urejevalnik";

export default async function NovRecept() {
  await zahtevajAdmina();
  const surovine = await (await podatki()).seznamSurovin();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.urejevalnik.nov}</h1>
      <Urejevalnik recept={null} surovine={surovine} />
    </section>
  );
}
