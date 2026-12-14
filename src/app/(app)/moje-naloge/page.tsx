import { vJeziku } from "@/lib/prevod-streznik";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { danes, dodajDni, imeDneva, konecTedna } from "@/lib/datum";
import { podatki } from "@/lib/podatki";
import { povzetekKolicine } from "@/lib/povzetek-kolicine";
import { zagotoviFiksne } from "@/lib/plan-streznik";
import { zLastniki } from "@/lib/vloge-streznik";
import { zahtevajPrijavo } from "@/lib/seja";
import { NalogaKartica } from "../naloga-kartica";
import { stanjeIzDnevnika, vDogodek } from "@/lib/izvedba";
import { posebneNaloge } from "@/lib/zaloga-streznik";
import { Osvezevalec } from "../osvezevalec";
import { opozorilaCakanja } from "@/lib/izvedbe-streznik";
import { Cakajoce } from "./cakajoce";

// Moje naloge: naloge na čakanju (s timerji, potekle na vrhu), aktivna naloga
// in naloge iz plana, ki sem jih prevzel ali so moje po vlogi.
export default async function MojeNaloge() {
  const B = await besedila();
  const u = await zahtevajPrijavo("/moje-naloge");
  const p = await podatki();
  const vseIzvedbe = await p.odprteIzvedbeUporabnika(u.id);
  const izvedbe = vseIzvedbe.filter((i) => i.status !== "na_cakanju");
  const naPremoru = new Set<string>();
  for (const i of izvedbe) {
    if (stanjeIzDnevnika(i.zacetek, (await p.dogodkiIzvedbe(i.id)).map(vDogodek)).vPavzi) naPremoru.add(i.id);
  }
  const { cakajoce, casStreznika } = await opozorilaCakanja(u);
  const recepti = new Map((await p.seznamReceptov()).map((r) => [r.id, r.ime]));
  const dan = danes();
  await zagotoviFiksne(u, dan, konecTedna(dan), dan);
  const moje = (await zLastniki(await p.planNaloge(dodajDni(dan, -30), konecTedna(dan)))).filter(
    (n) => (n.prevzelId === u.id || n.kandidati?.includes(u.id)) && n.status !== "koncano",
  );
  const posebne = await posebneNaloge(u, moje);
  const polniRecepti = new Map(
    await Promise.all(
      [...new Set(moje.map((n) => n.receptId).filter((x): x is string => !!x))].map(
        async (id) => {
          const r = await p.receptPoId(id);
          return [id, r ? await vJeziku(r) : null] as const;
        },
      ),
    ),
  );
  const izvedbaNaloge = new Map(vseIzvedbe.filter((i) => i.planNalogaId).map((i) => [i.planNalogaId!, i.id]));
  const ura = new Intl.DateTimeFormat("sl-SI", {
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "numeric",
    timeZone: "Europe/Ljubljana",
  });

  return (
    <section className="flex flex-col gap-4">
      <Osvezevalec />
      <h1 className="sr-only">{B.zavihki.mojeNaloge}</h1>

      {cakajoce.length > 0 && (
        <>
          <h2 className="text-2xl font-bold">{B.izvedba.naCakanjuSeznam}</h2>
          <Cakajoce cakajoce={cakajoce} casStreznika={casStreznika} />
        </>
      )}

      <h2 className="text-2xl font-bold">{B.izvedba.aktivnaNaloga}</h2>
      {izvedbe.length === 0 && <p className="text-xl text-gray-600">{B.izvedba.niOdprtih}</p>}
      <ul className="flex flex-col gap-3">
        {izvedbe.map((i) => (
          <li key={i.id}>
            <Link
              href={`/izvedba/${i.id}`}
              className="flex min-h-14 items-center gap-4 rounded-xl border-2 border-green-800 bg-green-50 p-4 active:bg-green-100"
            >
              <span className="flex flex-1 flex-col">
                <span className="text-xl font-bold">{polniRecepti.get(i.receptId)?.ime ?? recepti.get(i.receptId) ?? "Recept"}</span>
                <span className="text-gray-700">
                  {ura.format(i.zacetek)} · {naPremoru.has(i.id) ? B.izvedba.vPavzi : (B.izvedba.status[i.status as keyof typeof B.izvedba.status] ?? i.status)}
                </span>
              </span>
              <span className="text-lg font-bold text-green-900">{B.izvedba.nadaljujIzvedbo}</span>
              <ChevronRight size={28} />
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="mt-4 text-2xl font-bold">{B.plan.mojeDanes}</h2>
      {moje.length === 0 && <p className="text-xl text-gray-600">{B.plan.niMojih}</p>}
      <ul className="flex flex-col gap-3">
        {moje.map((n) => {
          const r = n.receptId ? polniRecepti.get(n.receptId) : null;
          return (
            <li key={n.id} className="flex flex-col gap-1">
              {n.datum !== dan && <span className="text-lg font-semibold text-gray-600 first-letter:uppercase">{imeDneva(n.datum, false, B.locale)}</span>}
              <NalogaKartica
                nujno={n.datum < dan}
                naloga={{
                  ...n,
                  receptIme: r?.ime ?? n.receptIme,
                  kolicina: r && n.narocilo ? povzetekKolicine(r, n.narocilo) : null,
                  izvedbaId: izvedbaNaloge.get(n.id) ?? null,
                  posebna: posebne.get(n.id),
                }}
                jaz={{ id: u.id, vloga: u.vloga }}
                uporabniki={[]}
                zacniPrvi={u.vloga !== "admin" && n.datum <= dan}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
