import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";
import { vJeziku } from "@/lib/prevod-streznik";
import type { NarociloKolicine } from "@/lib/podatki/tipi";
import { IzberiKolicino } from "./izberi-kolicino";

// Zaslon 1: količina. Če je količina vpisana v planu, velja ta in se ne spreminja;
// sicer predlog = zadnja narejena šarža tega recepta.
export default async function NovaIzvedba({ params, searchParams }: PageProps<"/izvedba/nova/[receptId]">) {
  const { receptId } = await params;
  const { naloga: nalogaId, k } = await searchParams;
  await zahtevajPrijavo(`/izvedba/nova/${receptId}`);
  const p = await podatki();
  const izvirnik = await p.receptPoId(receptId);
  if (!izvirnik || !izvirnik.aktiven) notFound();
  const recept = await vJeziku(izvirnik);

  const naloga =
    typeof nalogaId === "string" ? await p.planNalogaPoId(nalogaId) : null;
  const izPlana = naloga && naloga.receptId === receptId ? naloga : null;
  const zadnja = await p.zadnjaIzvedbaRecepta(receptId);
  // Količina, izbrana na strani recepta; neveljavna se prezre (izberi-kolicino.tsx jo preveri).
  let izbrana: NarociloKolicine | null = null;
  try {
    const x = typeof k === "string" ? JSON.parse(k) : null;
    if (x && ["sarze", "kg", "embalaza"].includes(x.nacin) && typeof x.kosi === "object") izbrana = x;
  } catch {}

  return (
    <main className="flex flex-col gap-2 p-3 pb-24">
      <header className="flex items-center gap-1">
        <Link
          href={izPlana ? "/" : `/recepti/${receptId}`}
          aria-label={izPlana ? "Plan dela" : recept.ime}
          className="flex min-h-14 min-w-14 shrink-0 items-center justify-center text-green-900"
        >
          <ChevronLeft size={28} />
        </Link>
        <h1 className="text-2xl font-bold">{recept.ime}</h1>
      </header>
      <IzberiKolicino
        recept={recept}
        predlog={izPlana?.narocilo ?? izbrana ?? zadnja?.narocilo ?? null}
        izvorPredloga={izPlana?.narocilo ? "plan" : izbrana ? null : zadnja ? "zadnja" : null}
        planNalogaId={izPlana?.id ?? null}
        opomba={izPlana?.opomba ?? null}
      />
    </main>
  );
}
