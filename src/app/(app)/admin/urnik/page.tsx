import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { stanjeUrnika } from "@/lib/vloge-streznik";
import { VlogeInUrnik } from "./vloge-in-urnik";

export default async function UrnikStran() {
  const B = await besedila();
  await zahtevajAdmina();
  const stanje = await stanjeUrnika(await podatki());
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.admin.urnik}</h1>
      <p className="text-lg text-gray-700">{B.urnik.pojasnilo}</p>
      <VlogeInUrnik {...stanje} />
    </section>
  );
}
