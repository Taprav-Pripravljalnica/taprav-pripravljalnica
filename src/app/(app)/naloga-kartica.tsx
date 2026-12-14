"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, BookOpen, Check, Hand, Pencil, Play, Trash2, Undo2, UserCheck } from "lucide-react";
import { useB } from "@/components/jezik";
import type { PlanNaloga } from "@/lib/podatki/tipi";
import type { NalogaZLastnikom } from "@/lib/urnik";
import type { PosebnaNaloga } from "@/lib/zaloga-streznik";
import {
  dodeliNalogo,
  izdanoAkcija,
  koncajNalogo,
  odstraniNalogo,
  razveljaviNalogo,
  prevzemiNalogo,
  sprostiNalogo,
  type RezultatPlana,
} from "./plan-akcije";

export type NalogaPrikaz = NalogaZLastnikom & { kolicina: string | null; izvedbaId: string | null; posebna?: PosebnaNaloga; drugiDan?: boolean };

const BARVE: Record<PlanNaloga["status"], string> = {
  odprto: "border-gray-300 bg-white",
  prevzeto: "border-green-400 bg-green-50",
  v_delu: "border-green-700 bg-green-50",
  na_cakanju: "border-amber-500 bg-amber-50",
  koncano: "border-gray-200 bg-gray-50 opacity-70",
};

const gumb = "flex min-h-14 items-center justify-center gap-2 rounded-xl px-4 text-lg font-bold";

export function NalogaKartica({
  naloga: n,
  jaz,
  uporabniki,
  nujno = false,
  zacniPrvi = false,
}: {
  nujno?: boolean;
  /** Zaposleni, današnja prosta naloga z receptom: glavni gumb je »Začni recept«. */
  zacniPrvi?: boolean;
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
  const prviZacni = zacniPrvi && n.status === "odprto" && !!n.receptId;
  const ime = n.vrsta === "obhod" ? B.zaloga.obhod : (n.receptIme ?? n.besedilo ?? "");

  return (
    <article
      className={`flex flex-col gap-3 rounded-xl border-2 p-4 ${BARVE[n.status]} ${
        nujno ? "!border-4 !border-red-600 !bg-red-50" : ""
      }`}
    >
      {nujno && (
        <span className="flex items-center gap-2 self-start rounded-full bg-red-600 px-3 py-1 text-sm font-semibold text-white">
          <AlertTriangle size={18} /> {B.plan.nujno}
        </span>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col">
          <span className="flex items-center gap-2 text-xl font-bold">
            {n.receptId && <BookOpen size={22} className="shrink-0 text-green-900" />}
            {n.drugiDan ? B.osnutek.drugiDan(ime) : ime}
          </span>
          <span className="text-lg text-gray-700">{n.kolicina ?? (n.receptId ? B.plan.brezKolicine : "")}</span>
          {n.opomba && <span className="text-lg italic text-gray-700">{n.opomba}</span>}
        </div>
        <span className="shrink-0 rounded-full bg-white/70 px-3 py-1 text-sm font-semibold">
          {B.plan.status[n.status]}
        </span>
      </div>

      {n.prevzelIme && n.status !== "koncano" && (
        <p className="flex items-center gap-2 text-lg font-semibold text-green-900">
          <UserCheck size={22} /> {n.samodejni ? `${n.prevzelIme} · ${n.vlogaIme}` : B.plan.prevzel(n.prevzelIme)}
        </p>
      )}
      {n.zaVlogo && <p className="text-lg font-semibold text-green-900">{B.plan.zaVlogo(n.zaVlogo)}</p>}
      {n.vlogaIme && !n.samodejni && !n.zaVlogo && (
        <p className="text-lg text-gray-700">
          {B.plan.privzeto(n.privzetiLastnikIme ? `${n.vlogaIme} (${n.privzetiLastnikIme})` : n.vlogaIme)}
        </p>
      )}
      {n.status === "koncano" && n.koncalIme && <p className="text-lg text-gray-700">{B.plan.koncal(n.koncalIme)}</p>}

      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}

      {n.posebna?.smeObhod && (
        <Link href={`/obhod/${n.id}`} className={`${gumb} ${n.status === "koncano" ? "bg-gray-200" : "bg-green-800 text-white"}`}>
          <Play size={24} /> {n.status === "koncano" ? B.zaloga.poglej : B.zaloga.zacni}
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
          {(n.status === "odprto" || (n.samodejni && !moja)) && (
            <button
              type="button"
              disabled={poteka}
              onClick={() => izvedi(() => prevzemiNalogo(n.id))}
              className={`${gumb} disabled:opacity-40 ${
                prviZacni ? "order-last w-full text-green-900 underline" : "flex-1 bg-green-800 text-white active:bg-green-900"
              }`}
            >
              <Hand size={24} /> {prviZacni ? B.plan.prevzemiPozneje : B.plan.prevzemi}
            </button>
          )}

          {n.receptId && (n.status === "odprto" || (moja && n.status === "prevzeto")) && (
            <Link
              href={`/izvedba/nova/${n.receptId}?naloga=${n.id}`}
              className={`${gumb} flex-1 ${n.status === "odprto" && !prviZacni ? "bg-gray-200" : "bg-green-800 text-white"}`}
            >
              <Play size={24} /> {B.plan.zacniRecept}
            </Link>
          )}
          {moja && n.izvedbaId && (
            <Link href={`/izvedba/${n.izvedbaId}`} className={`${gumb} flex-1 bg-green-800 text-white`}>
              <Play size={24} /> {B.plan.nadaljuj}
            </Link>
          )}

          {(moja || admin) && !n.receptId && !n.vrsta && n.status !== "odprto" && (
            <button
              type="button"
              disabled={poteka}
              onClick={() => izvedi(() => koncajNalogo(n.id))}
              className={`${gumb} flex-1 bg-green-800 text-white disabled:opacity-40`}
            >
              <Check size={24} /> {B.plan.koncano}
            </button>
          )}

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
    </article>
  );
}
