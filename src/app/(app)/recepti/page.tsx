import Link from "next/link";
import { ChevronRight, Plus } from "lucide-react";
import { B } from "@/lib/besedila";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";

export default async function Recepti() {
  const u = await zahtevajPrijavo("/recepti");
  const vsi = await (await podatki()).seznamReceptov();
  const recepti = u.vloga === "admin" ? vsi : vsi.filter((r) => r.aktiven);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">{B.zavihki.recepti}</h1>
        {u.vloga === "admin" && (
          <Link
            href="/recepti/nov"
            className="flex min-h-14 items-center gap-2 rounded-xl bg-green-800 px-5 text-lg font-bold text-white active:bg-green-900"
          >
            <Plus size={24} /> {B.urejevalnik.nov}
          </Link>
        )}
      </div>
      {recepti.length === 0 && <p className="text-xl text-gray-600">{B.recepti.prazno}</p>}
      <ul className="flex flex-col gap-3">
        {recepti.map((r) => (
          <li key={r.id}>
            <Link
              href={`/recepti/${r.id}`}
              className="flex min-h-[72px] items-center gap-4 rounded-xl border border-gray-300 p-4 active:bg-green-50"
            >
              {r.stevilka !== null && (
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-green-900 text-xl font-bold text-white">
                  {r.stevilka}
                </span>
              )}
              <span className="flex flex-1 flex-col">
                <span className="text-xl font-bold">{r.ime}</span>
                <span className="text-gray-600">
                  {r.kategorija}
                  {!r.aktiven && ` · ${B.recepti.neaktiven}`}
                </span>
              </span>
              <ChevronRight size={28} className="shrink-0 text-gray-500" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
