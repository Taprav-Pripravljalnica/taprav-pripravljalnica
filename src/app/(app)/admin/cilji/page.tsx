import { besedila } from "@/lib/jezik";
import { vJeziku } from "@/lib/prevod-streznik";
import { zahtevajAdmina } from "@/lib/seja";
import { cilji } from "@/lib/zaloga-streznik";
import { KarticaCilja } from "./kartica";

export default async function Cilji() {
  const B = await besedila();
  await zahtevajAdmina();
  const izdelki = await cilji(vJeziku);
  // nujni na vrh, nato tisti s predlogom
  izdelki.sort((a, b) => Number(b.nujno) - Number(a.nujno) || Number(!!b.predlog) - Number(!!a.predlog));

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold">{B.cilji.naslov}</h1>
      <p className="text-lg text-gray-700">{B.cilji.pojasnilo}</p>
      {izdelki.length === 0 && <p className="text-lg text-gray-500">{B.niVnosov}</p>}
      <ul className="grid gap-x-8 gap-y-6 lg:grid-cols-2 2xl:grid-cols-3">
        {izdelki.map((i) => (
          // ključ z vrednostmi: po potrjenem predlogu polja pokažejo nove številke
          <KarticaCilja key={`${i.kljuc}|${JSON.stringify(i.cilj)}`} izdelek={i} />
        ))}
      </ul>
    </section>
  );
}
