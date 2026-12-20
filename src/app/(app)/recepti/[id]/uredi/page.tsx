import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";
import { Urejevalnik } from "../../urejevalnik";

export default async function UrediRecept({ params }: PageProps<"/recepti/[id]/uredi">) {
  const B = await besedila();
  await zahtevajAdmina();
  const { id } = await params;
  const p = await podatki();
  const recept = await p.receptPoId(id);
  if (!recept) notFound();
  const vloge = (await p.seznamVlog()).filter((v) => v.aktivna || v.id === recept.lastnikVlogaId);
  const vsi = await p.seznamReceptov();
  const edinstvene = (xs: (string | null)[]) => [...new Set(xs.map((x) => x?.trim()).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "sl"));
  const predlogi = { kategorije: edinstvene(vsi.map((r) => r.kategorija)), shranjevanje: edinstvene(vsi.map((r) => r.shranjevanje)) };
  return (
    <section className="flex flex-col gap-4">
      <Link href={`/recepti/${id}`} className="flex min-h-10 items-center gap-1 self-start text-lg font-semibold text-green-900">
        <ChevronLeft size={28} /> {recept.ime}
      </Link>
      <h1 className="text-3xl font-bold">
        {B.urejevalnik.uredi} · {B.urejevalnik.verzija(recept.trenutnaVerzija)}
      </h1>
      <Urejevalnik recept={recept} surovine={await p.seznamSurovin()} vloge={vloge} oprema={await p.seznamOpreme()} predlogi={predlogi} />
    </section>
  );
}
