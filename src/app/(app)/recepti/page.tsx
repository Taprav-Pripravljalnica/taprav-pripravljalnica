import Link from "next/link";
import { Prevajanje } from "./prevajanje";
import { SeznamReceptov } from "./seznam";
import { Plus } from "lucide-react";
import { besedila, trenutniJezik } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";

export default async function Recepti() {
  const B = await besedila();
  const u = await zahtevajPrijavo("/recepti");
  const vsi = await (await podatki()).seznamReceptov();
  const vidni = u.vloga === "admin" ? vsi : vsi.filter((r) => r.aktiven);
  // Imena v jeziku osebe (iz povzetka; prazen prevod pomeni slovenščino)
  const jezik = await trenutniJezik();
  const ali = (prevod: string | undefined, izvirnik: string) => (prevod && prevod.trim() ? prevod : izvirnik);
  const recepti = vidni.map((r) => {
    const pr = jezik === "sl" ? undefined : r.prevodi?.[jezik];
    return { ...r, ime: ali(pr?.ime, r.ime), kategorija: r.kategorija ? ali(pr?.kategorija, r.kategorija) : r.kategorija };
  });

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
      {u.vloga === "admin" && <Prevajanje />}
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
