"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Pencil, Play, Trash2, Undo2 } from "lucide-react";
import { useB } from "@/components/jezik";
import { Dialog } from "@/app/izvedba/[id]/deli";
import { nadaljujRecept, zacniPripravo } from "@/app/izvedba/akcije";
import { smePopravitiIzplen } from "@/lib/pravice";
import { odziv } from "@/lib/alarm";
import { pokaziRazveljavi } from "@/components/trak-razveljavi";
import type { NalogaZLastnikom } from "@/lib/urnik";
import type { PosebnaNaloga } from "@/lib/zaloga-streznik";
import {
  dodeliNalogo,
  izdanoAkcija,
  koncajNalogo,
  prevzemiNalogo,
  odstraniNalogo,
  razveljaviNalogo,
  sprostiNalogo,
  type RezultatPlana,
} from "./plan-akcije";

export type NalogaPrikaz = NalogaZLastnikom & { kolicina: string | null; posebna?: PosebnaNaloga; nadaljuj?: boolean };

const gumb = "flex min-h-14 items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold";

export function NalogaKartica({
  naloga: n,
  jaz,
  uporabniki,
}: {
  naloga: NalogaPrikaz;
  jaz: { id: string; vloga: "admin" | "uporabnik" } | null;
  uporabniki: { id: string; ime: string }[];
}) {
  const B = useB();
  const router = useRouter();
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  const [brisem, setBrisem] = useState(false);
  const [izdano, setIzdano] = useState<string | null>(null);

  const izvedi = (fn: () => Promise<RezultatPlana>) =>
    zacni(async () => {
      setNapaka(null);
      const r = await fn();
      if (!r.ok) setNapaka(r.napaka);
      router.refresh();
    });

  const moja = jaz && n.prevzelId === jaz.id;
  const admin = jaz?.vloga === "admin";
  return (
    <div className="flex flex-col gap-3">
      {n.opomba && <p className="text-lg italic text-gray-700">{n.opomba}</p>}

      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      {n.posebna?.smeObhod && n.status === "koncano" && (
        <Link href={`/obhod/${n.id}`} className={`${gumb} bg-gray-200`}>
          <Play size={24} /> {B.zaloga.poglej}
        </Link>
      )}

      {n.posebna?.smeIzdati && n.status !== "koncano" && (
        <div className="flex flex-wrap items-center gap-2">
          <input
            inputMode="numeric"
            aria-label={B.zaloga.kolicina}
            value={izdano ?? String(n.posebna.preostanek)}
            onChange={(e) => setIzdano(e.target.value)}
            className="h-10 w-24 rounded-xl border-2 border-gray-300 bg-white text-center text-xl font-bold"
          />
          <button
            type="button"
            disabled={poteka}
            onClick={() => {
              setIzdano(null);
              izvedi(() => izdanoAkcija(n.id, izdano ?? String(n.posebna!.preostanek)));
            }}
            className={`${gumb} flex-1 bg-green-800 text-white disabled:opacity-40`}
          >
            <Check size={24} /> {B.zaloga.izdano}
          </button>
          <span className="text-lg text-gray-700">{B.zaloga.naZalogi(n.posebna.naZalogi)}</span>
        </div>
      )}

      {jaz && n.status !== "koncano" && (
        <div className="flex flex-wrap gap-2">
          {(moja || admin) && n.status === "prevzeto" && !n.samodejni && (
            <button
              type="button"
              disabled={poteka}
              onClick={() => izvedi(() => sprostiNalogo(n.id))}
              className={`${gumb} bg-gray-200 disabled:opacity-40`}
            >
              <Undo2 size={22} /> {B.plan.sprosti}
            </button>
          )}

          {admin && (n.status === "odprto" || n.status === "prevzeto") && (
            <select
              aria-label={B.plan.dodeli}
              value=""
              disabled={poteka}
              onChange={(e) => e.target.value && izvedi(() => dodeliNalogo(n.id, e.target.value))}
              className="min-h-14 rounded-xl border-2 border-gray-300 bg-white px-3 text-lg"
            >
              <option value="">{B.plan.dodeli}</option>
              {uporabniki
                .filter((x) => x.id !== n.prevzelId)
                .map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.ime}
                  </option>
                ))}
            </select>
          )}

          {admin && n.receptId && (n.status === "odprto" || n.status === "prevzeto") && (
            <Link href={`/plan/${n.id}`} className={`${gumb} bg-gray-200`}>
              <Pencil size={22} /> {B.plan.kolicina}
            </Link>
          )}

          {admin && n.status !== "v_delu" && n.status !== "na_cakanju" && (
            <button
              type="button"
              disabled={poteka}
              onClick={() => (brisem ? izvedi(() => odstraniNalogo(n.id)) : setBrisem(true))}
              className={`${gumb} ${brisem ? "bg-red-700 text-white" : "bg-gray-200 text-red-800"} disabled:opacity-40`}
            >
              <Trash2 size={22} /> {brisem ? B.plan.odstraniVprasanje : B.plan.odstrani}
            </button>
          )}
        </div>
      )}

      {!n.vrsta &&
        (((n.status === "v_delu" || n.status === "na_cakanju") && (moja || admin)) || (n.status === "koncano" && admin)) && (
          <button
            type="button"
            disabled={poteka}
            onClick={() => (brisem ? izvedi(() => razveljaviNalogo(n.id)) : setBrisem(true))}
            className={`${gumb} self-start ${brisem ? "bg-red-700 text-white" : "bg-gray-200 text-red-800"} disabled:opacity-40`}
          >
            <Undo2 size={22} /> {brisem ? B.plan.razveljaviVprasanje : B.plan.razveljavi}
          </button>
        )}

      {smePopravitiIzplen(n, jaz) && (
        <Link href={`/plan/${n.id}/izplen`} className={`${gumb} self-start bg-gray-200`}>
          <Pencil size={22} /> {B.plan.popraviIzplen}
        </Link>
      )}
    </div>
  );
}

const znak = "flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-gray-200 text-green-800 disabled:opacity-40 lg:h-11 lg:w-11";

/** ▶ in ✓ ob vsaki odprti nalogi; pritisk se potrdi v oknu, ✓ prosta naloga pa naredi takoj in ponudi »Razveljavi«. */
export function HitriGumbi({ naloga: n, jaz }: { naloga: NalogaPrikaz; jaz: { id: string; vloga: "admin" | "uporabnik" } }) {
  const B = useB();
  const router = useRouter();
  const [vprasanje, setVprasanje] = useState<"play" | "kljukica" | null>(null);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [poteka, zacni] = useTransition();
  if (n.status === "koncano") return null;

  const svoja = n.prevzelId === jaz.id || jaz.vloga === "admin";
  const odprta = n.status === "odprto";

  // ▶: recept se začne, obhod se odpre, navadna naloga se prevzame
  const recept = n.receptId && (odprta || (n.prevzelId === jaz.id && n.status === "prevzeto")) ? `/izvedba/nova/${n.receptId}?naloga=${n.id}` : null;
  const obhod = n.posebna?.smeObhod ? `/obhod/${n.id}` : null;
  const prevzem = !n.receptId && !n.vrsta && (odprta || (!!n.samodejni && n.prevzelId !== jaz.id));
  const play = recept ?? obhod;

  // ✓: recept = »Narejeno« brez aplikacije, izdaja = izdan preostanek, ostalo = »Končano«
  let narejenoStran: string | null = null;
  let kljukica: { vprasanje: string; izvedi: () => Promise<RezultatPlana> } | null = null;
  if (n.posebna?.smeIzdati) {
    const kolicina = n.posebna.preostanek;
    kljukica = { vprasanje: B.plan.izdanoVprasanje(kolicina), izvedi: () => izdanoAkcija(n.id, String(kolicina)) };
  } else if (!n.vrsta && n.receptId) {
    if (odprta || (svoja && n.status === "prevzeto")) narejenoStran = `/plan/${n.id}/narejeno`;
  }
  const koncajTakoj = !n.posebna?.smeIzdati && !n.vrsta && !n.receptId && (odprta || svoja);

  const izvedi = (fn: () => Promise<RezultatPlana>) =>
    zacni(async () => {
      setNapaka(null);
      const r = await fn();
      if (!r.ok) setNapaka(r.napaka);
      setVprasanje(null);
      router.refresh();
    });

  const koncaj = () => {
    odziv();
    zacni(async () => {
      setNapaka(null);
      const r = await koncajNalogo(n.id);
      if (!r.ok) setNapaka(r.napaka);
      else pokaziRazveljavi({ id: n.id, ime: n.receptIme ?? n.besedilo ?? "", prejsnje: odprta ? "odprto" : "prevzeto" });
      router.refresh();
    });
  };

  const imePlay = n.nadaljuj ? B.plan.nadaljujRecept : recept ? B.plan.zacniRecept : obhod ? B.zaloga.zacni : B.plan.prevzemi;
  const imeKljukice = n.posebna?.smeIzdati ? B.zaloga.izdano : n.receptId ? B.plan.narejeno : B.plan.koncano;

  return (
    <>
      <div className="flex shrink-0 gap-2">
        {(play || prevzem || n.nadaljuj) && (
          <button type="button" aria-label={imePlay} title={imePlay} disabled={poteka} onClick={() => setVprasanje("play")} className={znak}>
            <Play size={24} fill="currentColor" />
          </button>
        )}
        {/* prazno mesto, da so kljukice poravnane */}
        {narejenoStran ? (
          <Link href={narejenoStran} aria-label={imeKljukice} title={imeKljukice} className={znak}>
            <Check size={26} strokeWidth={2.75} />
          </Link>
        ) : kljukica || koncajTakoj ? (
          <button
            type="button"
            aria-label={imeKljukice}
            title={imeKljukice}
            disabled={poteka}
            onClick={koncajTakoj ? koncaj : () => setVprasanje("kljukica")}
            className={znak}
          >
            <Check size={26} strokeWidth={2.75} />
          </button>
        ) : (
          (play || prevzem || n.nadaljuj) && <span className="w-14 shrink-0 lg:w-11" />
        )}
      </div>

      {vprasanje && (
        <Dialog naslov={n.vrsta === "obhod" ? B.zaloga.obhod : (n.receptIme ?? n.besedilo ?? "")} zapri={() => setVprasanje(null)}>
          <p className="text-xl font-semibold">
            {vprasanje === "kljukica" ? kljukica?.vprasanje : n.nadaljuj ? B.plan.nadaljujVprasanje : recept ? B.plan.zacniVprasanje : obhod ? `${B.zaloga.zacni}?` : B.plan.prevzemiVprasanje}
          </p>
          <div className="flex gap-2" onClickCapture={odziv}>
          {vprasanje === "play" && (n.nadaljuj || (recept && n.receptId && n.narocilo)) ? (
            // Količina je v planu: naravnost v pripravo, brez zaslona s količino. Večdnevni recept: naravnost v naslednji dan.
            <button
              type="button"
              disabled={poteka}
              onClick={() =>
                zacni(async () => {
                  setNapaka(null);
                  const r = await (n.nadaljuj ? nadaljujRecept(n.id) : zacniPripravo(n.receptId!, n.narocilo!, n.id));
                  if (r && !r.ok) {
                    setNapaka(r.napaka);
                    setVprasanje(null);
                  }
                })
              }
              className={`${gumb} flex-1 bg-green-800 text-white disabled:opacity-40`}
            >
              {B.plan.da}
            </button>
          ) : vprasanje === "play" && play ? (
            <Link href={play} className={`${gumb} flex-1 bg-green-800 text-white`}>
              {B.plan.da}
            </Link>
          ) : (
            <button
              type="button"
              disabled={poteka}
              onClick={() => izvedi(vprasanje === "play" ? () => prevzemiNalogo(n.id) : kljukica!.izvedi)}
              className={`${gumb} flex-1 bg-green-800 text-white disabled:opacity-40`}
            >
              {B.plan.da}
            </button>
          )}
          <button type="button" onClick={() => setVprasanje(null)} className={`${gumb} flex-1 bg-gray-200`}>
            {B.plan.ne}
          </button>
          </div>
        </Dialog>
      )}

      {napaka && <p role="alert" className="order-last w-full rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
    </>
  );
}
