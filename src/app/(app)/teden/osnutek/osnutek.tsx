"use client";

import { useState, useTransition, type ReactNode } from "react";
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";
import { useB } from "@/components/jezik";
import { SpodnjaVrstica } from "@/components/spodnja-vrstica";
import { casStetja, imeDneva } from "@/lib/datum";
import type { RazlogOsnutka } from "@/lib/podatki/tipi";
import type { PogledOsnutka } from "@/lib/osnutek-streznik";
import { potrdiAkcija, sestaviAkcija, urediAkcija, type RezultatOsnutka } from "./akcije";

const izbira = "h-14 w-full min-w-0 rounded-xl border border-gray-300 bg-white px-2 text-base lg:h-11";
const glavni = "min-h-14 rounded-xl bg-green-800 px-4 text-lg font-bold text-white disabled:opacity-40";
const drugotni = "min-h-14 rounded-xl bg-gray-200 px-4 text-lg font-bold disabled:opacity-40";
const ure = (min: number) => `${(Math.round(min / 6) / 10).toLocaleString("sl-SI")} h`;

function Stolpec({ datum, sprejema, children }: { datum: string; sprejema: boolean; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id: datum, disabled: !sprejema });
  return (
    <div ref={setNodeRef} className={`flex min-w-0 flex-col gap-2 border-t border-gray-300 py-3 lg:border-t-0 lg:border-l lg:px-2 lg:first:border-l-0 ${isOver ? "rounded-xl ring-4 ring-green-600" : ""}`}>
      {children}
    </div>
  );
}

/** Nova naloga osnutka; prime se za ročaj, da drsenje po telefonu še deluje. */
function Kartica({ kljuc, ime, naslov, onemogoceno, children }: { kljuc: string; ime: string; naslov: ReactNode; onemogoceno: boolean; children: ReactNode }) {
  const B = useB();
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: kljuc, disabled: onemogoceno });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Translate.toString(transform) }} className={`flex flex-col gap-2 border-t border-gray-300 bg-white pt-2 ${isDragging ? "relative z-10" : ""}`}>
      <div className="flex gap-2">
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`${B.splosno.premakni}: ${ime}`}
        className="flex min-h-14 w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg bg-gray-100 active:cursor-grabbing lg:min-h-11"
      >
        <GripVertical size={22} />
      </button>
      <div className="min-w-0 flex-1 break-words">{naslov}</div>
      </div>
      {children}
    </div>
  );
}

/** Teden na enem pogledu: ure po osebah in zasedenost strojev po dnevih; presežek je rdeč. */
function Pregled({ d, imeDne }: { d: PogledOsnutka; imeDne: (x: string) => string }) {
  const B = useB();
  const dnevi = d.dnevi.filter((x) => x.ure.length > 0 || x.stroji.length > 0 || d.izbiraDni.includes(x.datum));
  const osebe = [...new Set(dnevi.flatMap((x) => x.ure.map((o) => o.ime ?? "")))];
  const stroji = [...new Map(dnevi.flatMap((x) => x.stroji).map((s) => [s.opremaId, s.ime])).entries()];
  if (!osebe.length && !stroji.length) return null;
  const celica = (kljuc: string, vsebina: string, rdece: boolean) => (
    <td key={kljuc} className={`px-2 py-1 text-right tabular-nums ${rdece ? "bg-red-100 font-bold text-red-800" : ""}`}>{vsebina}</td>
  );
  return (
    <div className="flex flex-col gap-1">
      <h2 className="text-xl font-bold">{B.osnutek.pregled}</h2>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-base">
          <thead>
            <tr className="border-b border-gray-300 text-sm">
              <th className="sticky left-0 bg-white" />
              {dnevi.map((x) => (
                <th key={x.datum} className="px-2 py-1 text-right font-semibold whitespace-nowrap">{imeDne(x.datum)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {osebe.map((ime) => (
              <tr key={`o${ime}`} className="border-b border-gray-100">
                <th className="sticky left-0 bg-white px-2 py-1 text-left font-semibold whitespace-nowrap">{ime || B.osnutek.brezOsebe}</th>
                {dnevi.map((x) => {
                  const o = x.ure.find((u) => (u.ime ?? "") === ime);
                  return celica(x.datum, o ? ure(o.min) : "–", !!ime && !!o && o.min > d.maxMin);
                })}
              </tr>
            ))}
            {stroji.map(([id, ime]) => (
              <tr key={`s${id}`} className="border-b border-gray-100">
                <th className="sticky left-0 bg-white px-2 py-1 text-left font-semibold whitespace-nowrap">{ime}</th>
                {dnevi.map((x) => {
                  const s = x.stroji.find((z) => z.opremaId === id);
                  return celica(x.datum, s ? `${Math.round((s.minute / s.naVoljoMin) * 100)} %` : "–", !!s && s.minute > s.naVoljoMin);
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function Osnutek({ podatki: d }: { podatki: PogledOsnutka }) {
  const B = useB();
  const t = B.osnutek;
  const [napaka, setNapaka] = useState<string | null>(null);
  const [recept, setRecept] = useState("");
  const [dan, setDan] = useState(d.izbiraDni[0] ?? "");
  const [poteka, zacni] = useTransition();
  const odprt = d.stanje === "odprt";
  const zastarel = odprt && d.novoStetje !== null;
  const senzorji = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 400, tolerance: 8 } }),
    useSensor(KeyboardSensor),
  );
  const poslji = (f: () => Promise<RezultatOsnutka>) =>
    zacni(async () => {
      const r = await f();
      setNapaka(r.ok ? null : r.napaka);
    });
  const imeDne = (x: string) => imeDneva(x, true, B.locale);
  const razlog = (r: RazlogOsnutka) =>
    r.vrsta === "obhod"
      ? t.razlogObhod(r.zaloga.map((z) => t.zaloga(z.embalaza, z.stanje, z.cilj, z.zaprtje)).join("; "), r.zaporedna, r.sarz)
      : r.vrsta === "cikel"
        ? t.razlogCikel(imeDne(r.zmanjka))
        : t.razlogRocno;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-gray-700">{t.namig}</p>
      <p className="text-gray-700">{d.obhod ? (d.stanje === "ni" ? t.zadnjeStetje : t.obhod)(casStetja(d.obhod, B.locale)) : t.brezObhoda}</p>
      {d.stanje === "ni" && <p className="text-lg font-semibold">{t.ni}</p>}
      {d.stanje === "potrjen" && <p className="rounded-xl bg-green-100 p-3 text-lg font-semibold text-green-900">{t.potrjen}</p>}
      {zastarel && (
        <p className="rounded-xl bg-amber-100 p-3 text-lg text-amber-900">
          <b>{t.novoStetje(casStetja(d.novoStetje!, B.locale))}</b> {t.novoStetjePojasnilo}
        </p>
      )}
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      <div className="flex flex-col md:items-start">
        <button type="button" disabled={poteka || !d.izbiraDni.length} onClick={() => poslji(() => sestaviAkcija(d.teden))} className={odprt && !zastarel ? drugotni : glavni}>
          {zastarel ? t.sestaviZnova : odprt ? t.znova : t.sestavi}
        </button>
      </div>

      <Pregled d={d} imeDne={imeDne} />
      {odprt && d.predlogi.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border-2 border-amber-500 bg-amber-50 p-3">
          <h2 className="text-lg font-bold">{t.predlogi}</h2>
          {d.predlogi.map((p) => (
            <div key={p.kljuc} className="flex flex-wrap items-center justify-between gap-2">
              <span>{t.predlog(p.ime, imeDne(p.od), imeDne(p.na))}</span>
              <button type="button" disabled={poteka} onClick={() => poslji(() => urediAkcija(d.teden, { vrsta: "premakni", kljuc: p.kljuc, datum: p.na }))} className="min-h-14 rounded-xl bg-gray-200 px-4 font-bold disabled:opacity-40">
                {t.premakni}
              </button>
            </div>
          ))}
        </div>
      )}

      <DndContext
        id="osnutek"
        sensors={senzorji}
        onDragEnd={({ active, over }: DragEndEvent) => {
          const zdaj = d.dnevi.find((x) => x.nove.some((n) => n.kljuc === active.id))?.datum;
          if (over && over.id !== zdaj) poslji(() => urediAkcija(d.teden, { vrsta: "premakni", kljuc: String(active.id), datum: String(over.id) }));
        }}
      >
      <div className="grid gap-3 md:grid-cols-2 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none lg:gap-0">
        {d.dnevi.map((x) => (
          <Stolpec key={x.datum} datum={x.datum} sprejema={d.izbiraDni.includes(x.datum)}>
            <h2 className="text-xl font-bold">{imeDne(x.datum)}</h2>
            {x.obstojece.map((n) => (
              <div key={n.id} className="border-t border-gray-300 pt-2 break-words text-gray-700">
                {n.danRecepta ? t.danRecepta(n.danRecepta, n.ime) : n.ime}
                <span className="block text-sm">{[n.oseba, n.min > 0 ? ure(n.min) : null].filter(Boolean).join(", ")}</span>
              </div>
            ))}
            {x.nove.map((n) => (
              <Kartica
                key={n.kljuc}
                kljuc={n.kljuc}
                ime={n.ime}
                onemogoceno={poteka}
                naslov={
                  <p className="text-lg font-bold">
                    {n.ime} <span className="text-sm font-normal whitespace-nowrap">{ure(n.min)}</span>
                    {n.nujno && <span className="ml-2 rounded bg-red-100 px-1 text-sm text-red-900">{t.nujno}</span>}
                  </p>
                }
              >
                <p className="text-sm text-gray-700">{razlog(n.razlog)}</p>
                {n.zeVPlanu && <p className="text-sm font-semibold text-amber-700">{t.zeVPlanu}</p>}
                <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
                  <select aria-label={t.dan} disabled={poteka} value={x.datum} onChange={(e) => poslji(() => urediAkcija(d.teden, { vrsta: "premakni", kljuc: n.kljuc, datum: e.target.value }))} className={izbira}>
                    {[...new Set([x.datum, ...d.izbiraDni])].map((v) => (
                      <option key={v} value={v}>{imeDne(v)}</option>
                    ))}
                  </select>
                  <select aria-label={t.oseba} disabled={poteka} value={n.osebaId ?? ""} onChange={(e) => poslji(() => urediAkcija(d.teden, { vrsta: "oseba", kljuc: n.kljuc, osebaId: e.target.value || null }))} className={izbira}>
                    <option value="">{t.naVlogi}</option>
                    {n.osebe.map((o) => (
                      <option key={o.id} value={o.id}>{o.ime}</option>
                    ))}
                  </select>
                  <button type="button" disabled={poteka} onClick={() => poslji(() => urediAkcija(d.teden, { vrsta: "odstrani", kljuc: n.kljuc }))} className="col-span-2 min-h-14 justify-self-start text-base text-red-800 underline lg:col-span-1 lg:min-h-11">
                    {t.odstrani}
                  </button>
                </div>
              </Kartica>
            ))}
            {(x.ure.length > 0 || x.stroji.length > 0) && (
              <div className="border-t border-gray-200 pt-2 text-sm">
                {x.ure.map((o) => (
                  <p key={o.ime ?? ""} className={o.ime && o.min > d.maxMin ? "font-bold text-red-700" : ""}>
                    {o.ime ?? t.brezOsebe}: {ure(o.min)}
                    {o.ime && ` / ${ure(d.maxMin)}`}
                  </p>
                ))}
                {x.stroji.length > 0 && <p className="mt-1 font-semibold">{t.stroji}</p>}
                {x.stroji.map((s) => (
                  <p key={s.opremaId} className={s.minute > s.naVoljoMin ? "font-bold text-red-700" : ""}>
                    {s.ime}: {ure(s.minute)} / {ure(s.naVoljoMin)}
                    {s.nadomestek && ` → ${s.nadomestek}`}
                  </p>
                ))}
              </div>
            )}
          </Stolpec>
        ))}
      </div>
      </DndContext>

      {odprt && d.izbiraDni.length > 0 && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex w-full flex-col gap-1 font-semibold md:w-auto">
            {t.recept}
            <select value={recept} onChange={(e) => setRecept(e.target.value)} className={izbira}>
              <option value="">–</option>
              {d.recepti.map((r) => (
                <option key={r.id} value={r.id}>{r.ime}</option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1 font-semibold">
            {t.dan}
            <select value={dan} onChange={(e) => setDan(e.target.value)} className={izbira}>
              {d.izbiraDni.map((v) => (
                <option key={v} value={v}>{imeDne(v)}</option>
              ))}
            </select>
          </label>
          <button type="button" disabled={poteka || !recept} onClick={() => poslji(() => urediAkcija(d.teden, { vrsta: "dodaj", receptId: recept, datum: dan }))} className={drugotni}>
            {t.dodaj}
          </button>
        </div>
      )}

      {odprt && (
        <SpodnjaVrstica>
          <button type="button" disabled={poteka} onClick={() => poslji(() => potrdiAkcija(d.teden))} className={`flex-1 lg:flex-none lg:px-10 ${zastarel ? drugotni : glavni}`}>
            {t.potrdi}
          </button>
        </SpodnjaVrstica>
      )}
    </div>
  );
}
