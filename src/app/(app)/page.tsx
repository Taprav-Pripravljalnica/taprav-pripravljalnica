import { vJeziku } from "@/lib/prevod-streznik";
import Link from "next/link";
import { Eye, Plus } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { danes, dodajDni, imeDneva, konecTedna } from "@/lib/datum";
import { podatki, type PlanNaloga } from "@/lib/podatki";
import { naDrugiDan } from "@/lib/osnutek";
import { povzetekKolicine } from "@/lib/povzetek-kolicine";
import { trenutniUporabnik } from "@/lib/seja";
import { zagotoviFiksne } from "@/lib/plan-streznik";
import { zLastniki } from "@/lib/vloge-streznik";
import { razvrstiNaloge } from "@/lib/urnik";
import { opozorilaRoka, posebneNaloge } from "@/lib/zaloga-streznik";
import { AlertTriangle } from "lucide-react";
import { PogledPlana } from "./pogled-plana";
import { NalogaKartica, type NalogaPrikaz } from "./naloga-kartica";
import { Osvezevalec } from "./osvezevalec";

// Plan dela: viden vsem, tudi brez prijave (samo ogled).
// Prevzem nalog in ostali gumbi so na voljo samo prijavljenim.
export default async function PlanDela() {
  const B = await besedila();
  const u = await trenutniUporabnik();
  const p = await podatki();
  const dan = danes();
  await zagotoviFiksne(u, dan, konecTedna(dan), dan);
  const naloge = await zLastniki(await p.planNaloge(dan, konecTedna(dan)));
  // Neopravljene naloge iz prejšnjih dni (zadnjih 30) se prikažejo danes kot »nujno«.
  const zamujene = (await zLastniki(await p.planNaloge(dodajDni(dan, -30), dodajDni(dan, -1)))).filter(
    (n) => n.status !== "koncano",
  );

  // Količine kot besedilo (potrebujemo recepte)
  const recepti = new Map(
    await Promise.all(
      [...new Set([...naloge, ...zamujene].map((n) => n.receptId).filter((x): x is string => !!x))].map(
        async (id) => {
          const r = await p.receptPoId(id);
          return [id, r ? await vJeziku(r) : null] as const;
        },
      ),
    ),
  );
  // Moje izvedbe v teku -> gumb »Nadaljuj recept«
  const mojeIzvedbe = u ? await p.odprteIzvedbeUporabnika(u.id) : [];
  const izvedbaNaloge = new Map(mojeIzvedbe.filter((i) => i.planNalogaId).map((i) => [i.planNalogaId!, i.id]));
  const uporabniki = u?.vloga === "admin" ? (await p.seznamUporabnikov()).filter((x) => x.aktiven) : [];

  const posebne = await posebneNaloge(u, [...naloge, ...zamujene]);
  const opozorila = u ? await opozorilaRoka(vJeziku) : [];

  // Dvodnevni recept na drugi dan ni »nujno«, ampak današnja (ali prihodnja) naloga z oznako »2. dan«.
  const { delovniDnevi = [1, 2, 3, 4, 5] } = await p.nastavitve();
  const nujne: typeof zamujene = [];
  const vPlanu: ((typeof naloge)[number] & { drugiDan?: boolean })[] = [...naloge];
  for (const n of zamujene) {
    const drugi = naDrugiDan(n, n.receptId ? recepti.get(n.receptId) : null, delovniDnevi, dan);
    if (drugi) vPlanu.push(drugi);
    else nujne.push(n);
  }

  const prikaz = (n: PlanNaloga): NalogaPrikaz => {
    const r = n.receptId ? recepti.get(n.receptId) : null;
    return {
      ...n,
      receptIme: r?.ime ?? n.receptIme,
      kolicina: r && n.narocilo ? povzetekKolicine(r, n.narocilo) : null,
      izvedbaId: izvedbaNaloge.get(n.id) ?? null,
      posebna: posebne.get(n.id),
    };
  };

  const danasnje = vPlanu.filter((n) => n.datum === dan);
  const razdelki: { naslov: string; naloge: PlanNaloga[]; nujno?: boolean }[] = [
    ...(nujne.length ? [{ naslov: B.plan.nujnoNaslov, naloge: nujne, nujno: true }] : []),
    { naslov: B.plan.danesOdprto, naloge: danasnje.filter((n) => n.status === "odprto") },
    {
      naslov: B.plan.danesVDelu,
      naloge: danasnje.filter((n) => n.status === "prevzeto" || n.status === "v_delu" || n.status === "na_cakanju"),
    },
    { naslov: B.plan.koncanoDanes, naloge: danasnje.filter((n) => n.status === "koncano") },
  ];
  const prihodnji = vPlanu.filter((n) => n.datum > dan);
  const dnevi = [...new Set(prihodnji.map((n) => n.datum))].sort();

  const kartica = (n: PlanNaloga, nujno = false) => (
    <li key={n.id}>
      <NalogaKartica
        nujno={nujno}
        naloga={prikaz(n)}
        jaz={u ? { id: u.id, vloga: u.vloga } : null}
        uporabniki={uporabniki.map((x) => ({ id: x.id, ime: x.ime }))}
        zacniPrvi={!!u && u.vloga !== "admin" && n.datum <= dan}
      />
    </li>
  );

  // Zaposleni: moje, prosto, delajo drugi (vrstica), končano (zaprto). Admin in ogled ostaneta po stanjih.
  const moje = u && u.vloga !== "admin" ? razvrstiNaloge([...nujne, ...danasnje], u.id) : null;
  const jeNujna = new Set(nujne.map((n) => n.id));
  const karticaDanes = (n: PlanNaloga) => kartica(n, jeNujna.has(n.id));
  const povzetek = "flex min-h-14 cursor-pointer items-center";
  const zaZaposlenega = moje && (
    <>
      {([[B.plan.moje, moje.moje], [B.plan.prosto, moje.prosto]] as const).map(
        ([naslov, seznam]) =>
          seznam.length > 0 && (
            <div key={naslov} className="flex flex-col gap-3">
              <h2 className="text-2xl font-bold">
                {naslov} <span className="text-gray-500">({seznam.length})</span>
              </h2>
              <ul className="flex flex-col gap-3">{seznam.map(karticaDanes)}</ul>
            </div>
          ),
      )}
      {moje.drugi.length > 0 && (
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold">{B.plan.delajoDrugi}</h2>
          {moje.drugi.map((n) => (
            <details key={n.id}>
              <summary className={`${povzetek} text-lg ${jeNujna.has(n.id) ? "font-semibold text-red-700" : "text-gray-700"}`}>
                {[n.vrsta === "obhod" ? B.zaloga.obhod : (prikaz(n).receptIme ?? n.besedilo), n.prevzelIme].filter(Boolean).join(" · ")}
              </summary>
              <ul>{karticaDanes(n)}</ul>
            </details>
          ))}
        </div>
      )}
      {moje.koncano.length > 0 && (
        <details>
          <summary className={`${povzetek} text-xl font-bold`}>
            {B.plan.koncanoDanes} ({moje.koncano.length})
          </summary>
          <ul className="flex flex-col gap-3">{moje.koncano.map(karticaDanes)}</ul>
        </details>
      )}
      {nujne.length + danasnje.length === 0 && <p className="text-lg text-gray-500">{B.plan.prazno}</p>}
    </>
  );

  return (
    <section className="flex flex-col gap-4">
      <Osvezevalec />
      {!u && (
        <p className="flex items-center gap-3 rounded-xl bg-amber-100 p-4 text-lg font-semibold text-amber-900">
          <Eye size={28} className="shrink-0" /> {B.ogled.pasica}
        </p>
      )}
      <PogledPlana aktiven="danes" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="sr-only">{B.zavihki.plan}</h1>
          <p className="text-xl text-gray-600 first-letter:uppercase">{imeDneva(dan, false, B.locale)}</p>
        </div>
        {u?.vloga === "admin" && (
          <Link
            href={`/plan/nova?datum=${dan}`}
            className="flex min-h-14 items-center justify-center gap-2 rounded-xl max-md:w-full bg-green-800 px-4 text-lg font-bold text-white active:bg-green-900"
          >
            <Plus size={26} /> {B.plan.dodaj}
          </Link>
        )}
      </div>

      {opozorila.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border-2 border-red-600 bg-red-50 p-4">
          <h2 className="flex items-center gap-2 text-xl font-bold text-red-800">
            <AlertTriangle size={24} /> {B.zaloga.opozorila}
          </h2>
          <ul className="flex flex-col gap-1 text-lg">
            {opozorila.map((o) => (
              <li key={`${o.kljuc}|${o.izdelano}|${o.kolicina}`}>
                <b>{o.recept} · {o.embalaza}</b>: {o.kolicina} ×,{" "}
                {(o.pretecena ? B.zaloga.pretekla : B.zaloga.potece)(imeDneva(o.izteka!, false, B.locale))}
              </li>
            ))}
          </ul>
          <Link href="/odpisi" className="self-start text-lg font-semibold text-red-800 underline">
            {B.zaloga.odpisi}
          </Link>
        </div>
      )}

      {zaZaposlenega ?? razdelki.map(({ naslov, naloge: seznam, nujno }) => (
        <div key={naslov} className="flex flex-col gap-3">
          <h2 className={`text-2xl font-bold ${nujno ? "text-red-700" : ""}`}>
            {naslov} <span className={nujno ? "text-red-500" : "text-gray-500"}>({seznam.length})</span>
          </h2>
          {seznam.length === 0 ? (
            <p className="text-lg text-gray-500">{B.plan.prazno}</p>
          ) : (
            <ul className="flex flex-col gap-3">{seznam.map((n) => kartica(n, nujno))}</ul>
          )}
        </div>
      ))}

      <div className="flex flex-col gap-3">
        <h2 className="text-2xl font-bold">{B.plan.taTeden}</h2>
        {dnevi.length === 0 && <p className="text-lg text-gray-500">{B.plan.prazno}</p>}
        {dnevi.map((d) => (
          <div key={d} className="flex flex-col gap-2">
            <h3 className="flex items-center justify-between text-xl font-semibold text-gray-700 first-letter:uppercase">
              {imeDneva(d, false, B.locale)}
              {u?.vloga === "admin" && (
                <Link href={`/plan/nova?datum=${d}`} className="flex min-h-14 items-center gap-1 px-2 text-base text-green-900">
                  <Plus size={22} /> {B.plan.dodaj}
                </Link>
              )}
            </h3>
            <ul className="flex flex-col gap-3">{prihodnji.filter((n) => n.datum === d).map((n) => kartica(n))}</ul>
          </div>
        ))}
        {u?.vloga === "admin" && dnevi.length === 0 && dan !== konecTedna(dan) && (
          <Link href={`/plan/nova?datum=${dodajDni(dan, 1)}`} className="text-lg text-green-900 underline">
            {B.plan.dodaj}
          </Link>
        )}
      </div>
    </section>
  );
}
