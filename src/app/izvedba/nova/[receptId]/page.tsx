import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";
import { vJeziku } from "@/lib/prevod-streznik";
import { IzberiKolicino } from "./izberi-kolicino";

// Zaslon 1: količina. Če je količina vpisana v planu, velja ta;
// sicer predlog = zadnja narejena šarža tega recepta.
export default async function NovaIzvedba({ params, searchParams }: PageProps<"/izvedba/nova/[receptId]">) {
  const { receptId } = await params;
  const { naloga: nalogaId } = await searchParams;
  await zahtevajPrijavo(`/izvedba/nova/${receptId}`);
  const p = await podatki();
  const izvirnik = await p.receptPoId(receptId);
  if (!izvirnik || !izvirnik.aktiven) notFound();
  const recept = await vJeziku(izvirnik);

  const naloga =
    typeof nalogaId === "string" ? await p.planNalogaPoId(nalogaId) : null;
  const izPlana = naloga && naloga.receptId === receptId ? naloga : null;
  const zadnja = await p.zadnjaIzvedbaRecepta(receptId);

  return (
    <main className="flex flex-col gap-4 p-4 pb-32">
      <Link
        href={izPlana ? "/" : `/recepti/${receptId}`}
        className="flex min-h-14 items-center gap-1 self-start text-lg font-semibold text-green-900"
      >
        <ChevronLeft size={28} /> {izPlana ? "Plan dela" : recept.ime}
      </Link>
      <IzberiKolicino
        recept={recept}
        predlog={izPlana?.narocilo ?? zadnja?.narocilo ?? null}
        izvorPredloga={izPlana?.narocilo ? "plan" : zadnja ? "zadnja" : null}
        planNalogaId={izPlana?.id ?? null}
        opomba={izPlana?.opomba ?? null}
      />
    </main>
  );
}
