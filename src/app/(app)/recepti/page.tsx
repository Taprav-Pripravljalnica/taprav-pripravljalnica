import { vJeziku } from "@/lib/prevod-streznik";
import Link from "next/link";
import { SeznamReceptov } from "./seznam";
import { Plus } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";

export default async function Recepti() {
  const B = await besedila();
  const u = await zahtevajPrijavo("/recepti");
  const vsi = await (await podatki()).seznamReceptov();
  const vidni = u.vloga === "admin" ? vsi : vsi.filter((r) => r.aktiven);
  // Imena v jeziku osebe
  const p = await podatki();
  const recepti = await Promise.all(
    vidni.map(async (r) => {
      const polni = await p.receptPoId(r.id);
      const v = polni ? await vJeziku(polni) : null;
      return { ...r, ime: v?.ime ?? r.ime, kategorija: v?.kategorija ?? r.kategorija };
    }),
  );

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <h1 className="sr-only">{B.zavihki.recepti}</h1>
        {u.vloga === "admin" && (
          <Link
            href="/recepti/nov"
            className="flex min-h-10 items-center justify-center gap-2 rounded-xl max-md:w-full bg-green-800 px-4 text-lg font-bold text-white active:bg-green-900"
          >
            <Plus size={24} /> {B.urejevalnik.nov}
          </Link>
        )}
      </div>
      {recepti.length === 0 ? (
        <p className="text-xl text-gray-600">{B.recepti.prazno}</p>
      ) : (
        <SeznamReceptov
          recepti={recepti.map(({ id, stevilka, ime, kategorija, aktiven }) => ({ id, stevilka, ime, kategorija, aktiven }))}
        />
      )}
    </section>
  );
}
