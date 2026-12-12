import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { SeznamOpreme } from "./seznam-opreme";

export default async function OpremaStran() {
  const B = await besedila();
  await zahtevajAdmina();
  const oprema = await (await podatki()).seznamOpreme();
  return (
    <section className="flex max-w-3xl flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.admin.oprema}</h1>
      <p className="text-lg text-gray-700">{B.oprema.pojasnilo}</p>
      <SeznamOpreme oprema={oprema} />
    </section>
  );
}
