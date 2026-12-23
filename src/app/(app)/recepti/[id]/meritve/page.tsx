import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { stanjeIzDnevnika, vDogodek } from "@/lib/izvedba";
import { povzetekKoraka, MIN_MERITEV } from "@/lib/meritve";
import { podatki } from "@/lib/podatki";
import { besediloKoraka, preracunaj } from "@/lib/preracun";
import { zahtevajAdmina } from "@/lib/seja";
import { StdCas } from "./std-cas";

// Meritve po korakih: vsaka končana izvedba je meritev, standard potrdi admin.
export default async function Meritve({ params }: PageProps<"/recepti/[id]/meritve">) {
  const B = await besedila();
  await zahtevajAdmina();
  const { id } = await params;
  const p = await podatki();
  const recept = await p.receptPoId(id);
  if (!recept) notFound();
  // shortcut: bere vse končane izvedbe recepta (baza vrne največ 2000 najnovejših).
  const [verzije, izvedbe, oprema, uvozene] = await Promise.all([
    p.verzijeRecepta(id),
    p.koncaneIzvedbe({ od: "2000-01-01T00:00:00Z", do_: "2100-01-01T00:00:00Z", uporabnikId: null, receptId: id }),
    p.seznamOpreme(),
    p.uvozeneMeritve(id),
  ]);
  // shortcut: ena poizvedba na izvedbo; ko jih bo na recept na stotine, dodaj skupno poizvedbo v podatkovno plast.
  const zPomocniki = await Promise.all(
    izvedbe.map(async (i) => {
      const s = stanjeIzDnevnika(i.izvedba.zacetek, (await p.dogodkiIzvedbe(i.izvedba.id)).map(vDogodek));
      return { ...i, pomocnikov: s.zakljucek?.pomocniki?.length ?? null };
    }),
  );
  const datum = new Intl.DateTimeFormat("sl-SI", { day: "numeric", month: "numeric", year: "numeric", timeZone: "Europe/Ljubljana" });
  // meritve so preračunane na 1 šaržo, zato tudi količine v besedilu
  const sarza = preracunaj(recept, { nacin: "sarze", sarze: 1, kosi: {} });
  const min = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

  return (
    <section className="flex max-w-3xl flex-col gap-4">
      <Link href={`/recepti/${id}`} className="flex min-h-10 items-center gap-1 self-start text-lg font-semibold text-green-900">
        <ChevronLeft size={28} /> {recept.ime}
      </Link>
      <h1 className="text-2xl font-bold">{B.meritve.naslov}</h1>
      <p className="text-lg text-gray-700">{B.meritve.pojasnilo}</p>
      <ol className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:items-start">
        {recept.koraki.map((k, i) => {
          const m = povzetekKoraka(k, verzije, zPomocniki, oprema, uvozene);
          return (
            <li key={k.id} className="flex flex-col gap-2 rounded-xl border border-gray-300 p-4">
              <p className="text-lg font-semibold">
                {i + 1}. {besediloKoraka(k.besedilo, recept, sarza).map((d) => d.vsebina)}
              </p>
              <p className="text-lg">{B.meritve.standard(k.stdCasMin === null ? null : min(k.stdCasMin))}</p>
              <p className="text-lg">
                {m.n < MIN_MERITEV ? B.meritve.meri(m.n, MIN_MERITEV) : B.meritve.mediana(min(m.mediana!), m.n)}
              </p>
              {m.sprememba && (
                <p className="rounded-lg bg-amber-100 p-2 text-lg text-amber-950">
                  {B.meritve.spremenjen(datum.format(new Date(m.sprememba.cas)))}
                  {m.sprememba.prej !== null && m.mediana !== null &&
                    ` ${B.meritve.razlika(min(m.sprememba.prej), min(m.mediana), Math.round(m.sprememba.odstopanjePct ?? 0))}`}
                </p>
              )}
              <StdCas
                key={`${k.id}:${k.stdCasMin}`}
                receptId={id}
                korakId={k.id!}
                std={k.stdCasMin}
                predlog={m.n >= MIN_MERITEV ? Math.round(m.mediana! * 10) / 10 : null}
              />
            </li>
          );
        })}
      </ol>
    </section>
  );
}
