import { besedila } from "@/lib/jezik";
import { danes } from "@/lib/datum";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { stanjeUrnika } from "@/lib/vloge-streznik";
import { seznamZaprtij } from "@/lib/zaprtja-streznik";
import { Koledar } from "../koledar/koledar";
import { VlogeInUrnik } from "./vloge-in-urnik";

export default async function UrnikStran() {
  const B = await besedila();
  await zahtevajAdmina();
  const stanje = await stanjeUrnika(await podatki());
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{B.admin.urnik}</h1>
      <p className="text-lg text-gray-700">{B.urnik.pojasnilo}</p>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] xl:items-start xl:gap-x-8">
        <Koledar zaprtja={await seznamZaprtij()} danes={danes()} />
        <VlogeInUrnik {...stanje} />
      </div>
    </section>
  );
}
