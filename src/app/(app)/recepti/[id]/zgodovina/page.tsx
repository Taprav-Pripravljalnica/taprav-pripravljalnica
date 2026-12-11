import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { razlikeVerzij } from "@/lib/recept-urejanje";
import { zahtevajAdmina } from "@/lib/seja";

// Zgodovina sprememb recepta: vsaka verzija – kdo, kdaj, kaj (HACCP).
export default async function Zgodovina({ params }: PageProps<"/recepti/[id]/zgodovina">) {
  const B = await besedila();
  await zahtevajAdmina();
  const { id } = await params;
  const p = await podatki();
  const recept = await p.receptPoId(id);
  if (!recept) notFound();
  const verzije = await p.verzijeRecepta(id); // najnovejša prva
  const imena = new Map((await p.seznamUporabnikov()).map((u) => [u.id, u.ime]));
  const cas = new Intl.DateTimeFormat("sl-SI", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Ljubljana",
  });

  return (
    <section className="flex flex-col gap-4">
      <Link href={`/recepti/${id}`} className="flex min-h-10 items-center gap-1 self-start text-lg font-semibold text-green-900">
        <ChevronLeft size={28} /> {recept.ime}
      </Link>
      <h1 className="text-3xl font-bold">{B.urejevalnik.zgodovina}</h1>
      <ol className="flex flex-col gap-3">
        {verzije.map((v, i) => (
          <li key={v.verzija} className="flex flex-col gap-2 rounded-xl border border-gray-300 p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-bold">
                {B.urejevalnik.verzija(v.verzija)}
                {v.verzija === recept.trenutnaVerzija && (
                  <span className="ml-2 rounded-full bg-green-100 px-2 py-0.5 text-sm text-green-900">{B.urejevalnik.trenutna}</span>
                )}
              </h2>
              <span className="text-lg text-gray-700">
                {B.urejevalnik.spremenil(v.spremenilId ? (imena.get(v.spremenilId) ?? "?") : "—", cas.format(new Date(v.cas)))}
              </span>
            </div>
            <ul className="list-disc pl-6 text-lg">
              {razlikeVerzij(verzije[i + 1]?.vsebina ?? null, v.vsebina).map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
