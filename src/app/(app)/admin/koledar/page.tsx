import { besedila } from "@/lib/jezik";
import { danes } from "@/lib/datum";
import { zahtevajAdmina } from "@/lib/seja";
import { seznamZaprtij } from "@/lib/zaprtja-streznik";
import { Koledar } from "./koledar";

export default async function KoledarStran() {
  const B = await besedila();
  await zahtevajAdmina();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.koledar.naslov}</h1>
      <p className="text-lg text-gray-700">{B.koledar.pojasnilo}</p>
      <Koledar zaprtja={await seznamZaprtij()} danes={danes()} />
    </section>
  );
}
