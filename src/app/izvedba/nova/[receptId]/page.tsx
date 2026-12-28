import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";
import { vJeziku } from "@/lib/prevod-streznik";
import type { NarociloKolicine } from "@/lib/podatki/tipi";
import { IzberiKolicino } from "./izberi-kolicino";

// Količina (samo kjer še ni izbrana: recept in plan začneta naravnost v pripravo). Če je količina vpisana v planu, velja ta in se ne spreminja;
// sicer predlog = zadnja narejena šarža tega recepta.
export default async function NovaIzvedba({ params, searchParams }: PageProps<"/izvedba/nova/[receptId]">) {
  const { receptId } = await params;
  const { naloga: nalogaId, k } = await searchParams;
  const u = await zahtevajPrijavo(`/izvedba/nova/${receptId}`);
  const B = await besedila();
  const p = await podatki();
  const izvirnik = await p.receptPoId(receptId);
  if (!izvirnik || !izvirnik.aktiven) notFound();
  const recept = await vJeziku(izvirnik);

  const naloga =
    typeof nalogaId === "string" ? await p.planNalogaPoId(nalogaId) : null;
  const izPlana = naloga && naloga.receptId === receptId ? naloga : null;
  const zadnja = await p.zadnjaIzvedbaRecepta(receptId);
  const privzeta = await p.privzetaKolicina(receptId);
  // Ta recept (ta naloga) že teče: ponudi nadaljevanje, da se ne začne še enkrat.
  const vTeku = (await p.odprteIzvedbeUporabnika(u.id)).filter((i) => i.receptId === receptId && i.planNalogaId === (izPlana?.id ?? null));
  const ura = new Intl.DateTimeFormat("sl-SI", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric", timeZone: "Europe/Ljubljana" });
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
      {vTeku.map((i) => (
        <Link
          key={i.id}
          href={`/izvedba/${i.id}`}
          className="flex min-h-14 items-center justify-between gap-3 rounded-xl border-2 border-green-800 bg-green-50 px-4 text-lg active:bg-green-100"
        >
          <span>
            {B.plan.vTeku} · {ura.format(i.zacetek)}
          </span>
          <span className="flex items-center gap-1 font-bold text-green-900">
            {B.izvedba.nadaljujIzvedbo} <ChevronRight size={24} aria-hidden />
          </span>
        </Link>
      ))}
      <IzberiKolicino
        recept={recept}
        predlog={izPlana?.narocilo ?? izbrana ?? privzeta ?? zadnja?.narocilo ?? null}
        izvorPredloga={izPlana?.narocilo ? "plan" : izbrana ? null : privzeta ? "privzeta" : zadnja ? "zadnja" : null}
        planNalogaId={izPlana?.id ?? null}
        opomba={izPlana?.opomba ?? null}
      />
    </main>
  );
}
