import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { zahtevajPravico } from "@/lib/seja";
import { podatki } from "@/lib/podatki";
import { SKLADISCA } from "@/lib/podatki/tipi";
import { danes, dodajDni } from "@/lib/datum";
import { vJeziku } from "@/lib/prevod-streznik";
import { cilji } from "@/lib/zaloga-streznik";
import { ObrazecObhoda } from "./obrazec";

export default async function Obhod({ params }: PageProps<"/obhod/[id]">) {
  const B = await besedila();
  const { id } = await params;
  const u = await zahtevajPravico("obhod", `/obhod/${id}`);
  const n = await (await podatki()).planNalogaPoId(id);
  if (!n || n.arhivirano || n.vrsta !== "obhod") notFound();
  const izdelki = await cilji(vJeziku);
  const skupine = [...SKLADISCA, null]
    .map((s) => ({ ime: s ? B.zaloga.skladisca[s] : B.zaloga.skladisca.brez, izdelki: izdelki.filter((i) => i.skladisce === s) }))
    .filter((s) => s.izdelki.length);

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.zaloga.obhod}</h1>
      {!n.stetje ? (
        <ObrazecObhoda nalogaId={n.id} skupine={skupine} />
      ) : (
        <>
          <p className="rounded-xl bg-green-100 p-3 text-lg font-semibold text-green-900">{B.zaloga.shranjeno}</p>
          {skupine.map((s) => (
            <div key={s.ime} className="flex flex-col gap-2">
              <h2 className="text-2xl font-bold">{s.ime}</h2>
              <ul className="flex flex-col gap-1">
                {s.izdelki.map((i) => (
                  <li key={i.kljuc} className="flex justify-between gap-3 rounded-xl border border-gray-300 p-3 text-lg">
                    <span>{i.recept} · {i.embalaza}</span>
                    <b>{i.stanje}</b>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {u.vloga === "admin" && (
            <details className="rounded-xl border-2 border-green-800 p-3">
              <summary className="min-h-10 cursor-pointer text-xl font-bold text-green-900">{B.zaloga.pripraviPlan}</summary>
              <ul className="mt-2 flex flex-col gap-2">
                {[...new Map(izdelki.map((i) => [i.receptId, i.recept]))].map(([receptId, ime]) => (
                  <li key={receptId} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-col">
                      <b className="text-lg">{ime}</b>
                      {izdelki
                        .filter((i) => i.receptId === receptId)
                        .map((i) => (
                          <span key={i.kljuc} className="text-gray-700">
                            {i.embalaza}: {i.stanje}
                            {i.manjka > 0 && <b> · {B.cilji.manjka(i.manjka)}</b>}
                            {i.nujno && <b className="text-red-700"> · {B.cilji.nujno}</b>}
                          </span>
                        ))}
                    </span>
                    <Link
                      href={`/plan/nova?datum=${dodajDni(danes(), 1)}&recept=${receptId}&nazaj=/obhod/${n.id}`}
                      className="flex min-h-10 items-center gap-1 rounded-xl bg-green-800 px-4 text-lg font-bold text-white"
                    >
                      <Plus size={22} /> {B.plan.shrani}
                    </Link>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
    </section>
  );
}
