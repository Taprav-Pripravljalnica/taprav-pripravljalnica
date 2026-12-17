import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";
import { podatkiPorabe } from "@/lib/poraba-streznik";
import { Poraba } from "./poraba";

export default async function PorabaStran() {
  const B = await besedila();
  const u = await zahtevajAdmina();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.poraba.naslov}</h1>
      <p className="max-w-3xl text-lg text-gray-700">{B.poraba.navodilo}</p>
      <Poraba podatki={await podatkiPorabe(u)} />
    </section>
  );
}
