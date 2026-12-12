import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { dodajMesece, imeMeseca, obmocjeMeseca, taMesec, veljavenMesec } from "@/lib/datum";
import { opisMeje, zapisKkt } from "@/lib/kkt";
import { podatki } from "@/lib/podatki";
import { zahtevajAdmina } from "@/lib/seja";

// Evidenca korektivnih ukrepov: vsak »Ni OK« pri KKT. Samo za branje.
export default async function Odstopanja({ searchParams }: PageProps<"/admin/odstopanja">) {
  const B = await besedila();
  await zahtevajAdmina();
  const { mesec: m } = await searchParams;
  const mesec = veljavenMesec(m) ? m : taMesec();
  const { od, do_ } = obmocjeMeseca(mesec);
  const odstopanja = await (await podatki()).odstopanjaObdobja(od, do_);
  const cas = new Intl.DateTimeFormat("sl-SI", {
    day: "numeric",
    month: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Ljubljana",
  });
  const puscica = "flex h-10 w-11 items-center justify-center rounded-xl bg-gray-200 active:bg-gray-300";

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.admin.odstopanja}</h1>
      <div className="flex items-center justify-between gap-2">
        <Link href={`/admin/odstopanja?mesec=${dodajMesece(mesec, -1)}`} aria-label={B.odpis.prejsnji} className={puscica}>
          <ChevronLeft size={30} />
        </Link>
        <h2 className="text-center text-2xl font-bold first-letter:uppercase">{imeMeseca(mesec, B.locale)}</h2>
        {mesec === taMesec() ? (
          <span className="h-10 w-11" />
        ) : (
          <Link href={`/admin/odstopanja?mesec=${dodajMesece(mesec, 1)}`} aria-label={B.odpis.naslednji} className={puscica}>
            <ChevronRight size={30} />
          </Link>
        )}
      </div>

      {odstopanja.length === 0 ? (
        <p className="text-xl text-gray-600">{B.odstopanja.ni}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-gray-200 rounded-xl border border-gray-300">
          {odstopanja.map((o) => (
            <li key={o.id} className="flex flex-col gap-1 p-4 text-lg break-words">
              <span className="text-gray-700">
                {cas.format(o.cas)} · {o.uporabnikIme}
              </span>
              <b className="text-xl">
                {o.receptIme} · {o.korakSt === null ? B.recepti.kktPred : B.odstopanja.korak(o.korakSt + 1)}
              </b>
              <span className="font-semibold text-red-800">
                {zapisKkt(o.kkt, o.vrednost, o.meja, false)}
                {o.meja && ` (${B.odstopanja.meja} ${opisMeje(o.meja)})`}
              </span>
              <span>
                <b>{B.odstopanja.narobe}:</b> {o.narobe}
              </span>
              <span>
                <b>{B.odstopanja.ukrep}:</b> {o.ukrep}
              </span>
              <span className="text-base text-gray-600">{B.odstopanja.izvedba(cas.format(o.izvedbaZacetek))}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
