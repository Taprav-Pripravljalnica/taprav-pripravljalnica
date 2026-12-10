import { besedila } from "@/lib/jezik";
import { zahtevajPravico } from "@/lib/seja";
import { podatkiIzdaj } from "@/lib/izdaje-streznik";
import { danes } from "@/lib/datum";
import { Izdaje } from "./izdaje";

export default async function IzdajeStran() {
  const B = await besedila();
  const u = await zahtevajPravico("ureja_zalogo", "/izdaje");
  const d = (await podatkiIzdaj(u))!;
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.izdaje.naslov}</h1>
      <Izdaje podatki={d} danes={danes()} />
    </section>
  );
}
