import { notFound } from "next/navigation";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { imeDneva } from "@/lib/datum";
import { vJeziku } from "@/lib/prevod-streznik";
import { privzetoNarocilo } from "@/lib/preracun";
import { ObrazecKolicine } from "./obrazec";

export default async function KolicinaNaloge({ params }: PageProps<"/plan/[id]">) {
  const B = await besedila();
  await zahtevajAdmina();
  const p = await podatki();
  const n = await p.planNalogaPoId((await params).id);
  const r = n?.receptId ? await p.receptPoId(n.receptId) : null;
  if (!n || n.arhivirano || !r || (n.status !== "odprto" && n.status !== "prevzeto")) notFound();
  const recept = await vJeziku(r);

  return (
    <section className="flex flex-col gap-4 lg:max-w-3xl">
      <h1 className="text-2xl font-bold">{recept.ime}</h1>
      <p className="text-lg text-gray-600 first-letter:uppercase">{imeDneva(n.datum, false, B.locale)}</p>
      <ObrazecKolicine nalogaId={n.id} recept={recept} zacetno={n.narocilo ?? privzetoNarocilo(recept)} />
    </section>
  );
}
