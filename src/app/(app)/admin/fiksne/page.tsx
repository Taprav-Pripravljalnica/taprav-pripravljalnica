import { besedila } from "@/lib/jezik";
import { podatki, type Recept } from "@/lib/podatki";
import { povzetekKolicine } from "@/lib/povzetek-kolicine";
import { zahtevajAdmina } from "@/lib/seja";
import { FiksneNaloge } from "./fiksne-naloge";
import { UvozPlana } from "./uvoz-plana";

export default async function Fiksne() {
  const B = await besedila();
  await zahtevajAdmina();
  const p = await podatki();
  const aktivni = (await p.seznamReceptov()).filter((r) => r.aktiven);
  const polni = await p.receptiPoIdih(aktivni.map((r) => r.id));
  const recepti = aktivni.map((r) => polni.get(r.id)).filter((r): r is Recept => !!r);
  const fiksne = (await p.seznamFiksnih()).filter((f) => !f.tedenCikla).map((f) => {
    const r = recepti.find((x) => x.id === f.receptId);
    return { ...f, kolicina: r && f.narocilo ? povzetekKolicine(r, f.narocilo, B.skatle) : null };
  });
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{B.admin.fiksne}</h1>
      <p className="text-lg text-gray-700">{B.fiksne.pojasnilo}</p>
      <UvozPlana />
      <FiksneNaloge fiksne={fiksne} recepti={recepti} />
    </section>
  );
}
