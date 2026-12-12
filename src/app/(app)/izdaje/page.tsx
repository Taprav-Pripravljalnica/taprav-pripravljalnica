import Link from "next/link";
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
      <h1 className="sr-only">{B.izdaje.naslov}</h1>
      <Link href="/inventura" className="flex min-h-10 items-center self-start rounded-xl bg-gray-200 px-4 text-lg font-bold">
        {B.zaloga.inventura}
      </Link>
      <Izdaje podatki={d} danes={danes()} />
    </section>
  );
}
