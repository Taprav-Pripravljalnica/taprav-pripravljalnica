import Link from "next/link";
import { notFound } from "next/navigation";
import { Plus } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { zahtevajPravico } from "@/lib/seja";
import { podatki } from "@/lib/podatki";
import { SKLADISCA } from "@/lib/podatki/tipi";
import { danes, dodajDni, imeDneva, zacetekTedna } from "@/lib/datum";
import { fmt } from "@/lib/preracun";
import { DodajPredlog } from "./dodaj-predlog";
import { vJeziku } from "@/lib/prevod-streznik";
import { cilji, predlogiCikla, predlogiIzpusta, predlogiPlana } from "@/lib/zaloga-streznik";
import { vOklepaju } from "@/lib/pakiranje";
import { ObrazecObhoda } from "./obrazec";
import { IzpustiNalogo } from "./izpusti-nalogo";

export default async function Obhod({ params }: PageProps<"/obhod/[id]">) {
  const B = await besedila();
  const { id } = await params;
  const u = await zahtevajPravico("obhod", `/obhod/${id}`);
  const n = await (await podatki()).planNalogaPoId(id);
  if (!n || n.arhivirano || n.vrsta !== "obhod") notFound();
  const izdelki = await cilji(vJeziku);
  const predlogi = n.stetje && u.vloga === "admin" ? await predlogiPlana() : null;
  const ciklus = predlogi ? await predlogiCikla(u) : null;
  const izpusti = predlogi ? await predlogiIzpusta() : [];
  const skupine = [...SKLADISCA, null]
    .map((s) => ({ ime: s ? B.zaloga.skladisca[s] : B.zaloga.skladisca.brez, izdelki: izdelki.filter((i) => i.skladisce === s) }))
    .filter((s) => s.izdelki.length);

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.zaloga.obhod}</h1>
      {skupine.length === 0 && <p className="text-lg text-gray-500">{B.niVnosov}</p>}
      {!n.stetje ? (
        <ObrazecObhoda nalogaId={n.id} skupine={skupine} />
      ) : (
        <>
          <p className="rounded-xl bg-green-100 p-3 text-lg font-semibold text-green-900">{B.zaloga.shranjeno}</p>
          {u.vloga === "admin" && (
            <Link href="/teden/naslednji" className="flex min-h-14 items-center justify-center rounded-xl bg-green-800 px-4 text-lg font-bold text-white">
              {B.naslednji.nazaj}
            </Link>
          )}
          {skupine.map((s) => (
            <div key={s.ime} className="flex flex-col gap-2">
              <h2 className="text-2xl font-bold">{s.ime}</h2>
              <ul className="flex flex-col gap-1">
                {s.izdelki.map((i) => (
                  <li key={i.kljuc} className="flex justify-between gap-3 rounded-xl border border-gray-300 p-3 text-lg">
                    <span>{i.recept} · {i.embalaza}</span>
                    <b>{i.stanje}{vOklepaju(i.stanje, i.vSkatli, B.skatle)}</b>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {u.vloga === "admin" && (
            <details className="rounded-xl border-2 border-green-800 p-3">
              <summary className="min-h-14 cursor-pointer text-xl font-bold text-green-900">{B.zaloga.pripraviPlan}</summary>
              {izpusti.map((x) => {
                const ime = izdelki.find((i) => i.receptId === x.receptId)?.recept ?? "";
                const d = imeDneva(x.datum, true, B.locale);
                return (
                  <div key={x.nalogaId} className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-green-50 p-3">
                    <span className="flex flex-col">
                      <b className="text-lg">{ime}</b>
                      <span className="font-semibold text-green-900">{B.fiksne.izpustiPredlog(d)}</span>
                    </span>
                    <IzpustiNalogo nalogaId={x.nalogaId} dan={d} ime={ime} />
                  </div>
                );
              })}
              <ul className="mt-2 flex flex-col gap-2">
                {[...new Map(izdelki.map((i) => [i.receptId, i.recept]))].map(([receptId, ime]) => (
                  <li key={receptId} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex flex-col">
                      <b className="text-lg">{ime}</b>
                      {!predlogi?.get(receptId)?.vPlanu && predlogi?.get(receptId)?.serije.map((s) => (
                        <span key={s.datum} className="font-semibold text-green-900">
                          {imeDneva(s.datum, true, B.locale)}: {fmt(s.kg, 1)} kg
                        </span>
                      ))}
                      {ciklus?.has(receptId) &&
                        (() => {
                          const c = ciklus.get(receptId)!;
                          const d = imeDneva(c.datum, true, B.locale);
                          return (
                            <span className="font-semibold text-green-900">
                              {c.vrsta === "zgodaj"
                                ? B.cikel.zgodaj(imeDneva(c.zmanjka, true, B.locale), d)
                                : c.vrsta === "manj"
                                  ? B.cikel.manj(d, fmt(c.kg, 1))
                                  : B.cikel.izpust(d)}
                            </span>
                          );
                        })()}
                      {izdelki
                        .filter((i) => i.receptId === receptId)
                        .map((i) => (
                          <span key={i.kljuc} className="text-gray-700">
                            {i.embalaza}: {i.stanje}{vOklepaju(i.stanje, i.vSkatli, B.skatle)}
                            {i.manjka > 0 && <b> · {B.cilji.manjka(i.manjka)}</b>}
                            {i.nujno && <b className="text-red-700"> · {B.cilji.nujno}</b>}
                          </span>
                        ))}
                    </span>
                    {ciklus?.has(receptId) ? (
                      <DodajPredlog receptId={receptId} ciklicni napis={B.cikel.gumb[ciklus.get(receptId)!.vrsta]} />
                    ) : predlogi?.get(receptId)?.vPlanu ? (
                      <b className="text-lg text-gray-700">{B.zaloga.zeVPlanu(imeDneva(predlogi.get(receptId)!.vPlanu!, true, B.locale))}</b>
                    ) : predlogi?.has(receptId) ? (
                      <DodajPredlog receptId={receptId} />
                    ) : (
                      <Link
                        href={`/plan/nova?datum=${dodajDni(danes(), 1)}&recept=${receptId}&nazaj=/obhod/${n.id}`}
                        className="flex min-h-14 items-center gap-1 rounded-xl bg-gray-200 px-4 text-lg font-bold"
                      >
                        <Plus size={22} /> {B.plan.shrani}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
              {[...(predlogi?.values() ?? [])].some((x) => !x.vPlanu && x.serije.some((s) => s.datum <= dodajDni(zacetekTedna(danes()), 6))) && (
                <Link href={`/teden/surovine?od=${zacetekTedna(danes())}`} className="mt-3 flex min-h-14 items-center justify-center rounded-xl bg-gray-200 px-4 text-lg font-bold">
                  {B.zaloga.surovineTedna}
                </Link>
              )}
            </details>
          )}
        </>
      )}
    </section>
  );
}
