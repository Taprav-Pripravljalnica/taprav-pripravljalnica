"use client";

import { useState, useTransition } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarOff, Check, ChevronDown, ChevronLeft, ChevronRight, GripVertical, Plus } from "lucide-react";
import { useB } from "@/components/jezik";
import type { StatusNaloge } from "@/lib/podatki/tipi";
import { razporediNaloge } from "../plan-akcije";

export interface NalogaVTednu {
  id: string;
  ime: string;
  /** Izvira iz stalne naloge »po potrebi«: lahko odpade. */
  poPotrebi?: boolean;
  kolicina: string | null;
  status: StatusNaloge;
  oseba: string | null;
  /** Naloga prijavljenega: ime je odebeljeno. */
  moja: boolean;
  /** Vrstica za 2., 3. … dan večdnevnega recepta: ne premika se (dan določa prvi dan). */
  poznejsiDan: boolean;
  /** ▶ in ✓ v desnem kotu vrstice. */
  gumbi: React.ReactNode;
  /** Ostali gumbi in opomba; pokažejo se ob pritisku na vrstico. */
  podrobnosti: React.ReactNode;
}

interface Dan {
  datum: string;
  /** »sreda«, »sre.«, »23. 12.« in »23« */
  ime: string;
  kratko: string;
  datumIme: string;
  stevilka: string;
  preteklo: boolean;
  danes: boolean;
  naloge: NalogaVTednu[];
  /** Zaprtja in posebni dnevi iz koledarja (vrsta: opis). */
  zaprtje: string[];
  /** Pripravljalnica je ta dan zaprta. */
  zaprto: boolean;
}

const premakljiva = (n: NalogaVTednu) => !n.poznejsiDan && (n.status === "odprto" || n.status === "prevzeto");

function Vrstica({ n, rocaj }: { n: NalogaVTednu; rocaj?: React.ReactNode }) {
  const B = useB();
  const koncano = n.status === "koncano";
  const [odprta, setOdprta] = useState(false);
  // brez prevzema: odprta in prevzeta naloga sta prikazani enako (brez imena osebe)
  const stanje = n.status === "odprto" || n.status === "prevzeto" ? null : `${B.plan.status[n.status]}${n.oseba ? `, ${n.oseba}` : ""}`;
  const opis = [n.kolicina, n.poPotrebi && B.fiksne.poPotrebi, stanje].filter((x): x is string => !!x);
  const ime = `text-xl leading-tight break-words lg:text-lg lg:leading-tight ${n.moja ? "font-bold" : ""}`;
  return (
    <div className="border-t border-gray-300 py-2">
      <div className="relative flex items-center">
        {rocaj}
        {/* telefon: ▶ in ✓ desno od besedila; ozek stolpec: ob opisu, če je prostor, sicer pod njim */}
        <div className={`grid min-h-14 min-w-0 flex-1 grid-cols-[minmax(0,1fr)_auto] content-center gap-x-3 lg:flex lg:flex-wrap lg:items-center lg:gap-x-2 lg:gap-y-1 ${koncano ? "text-gray-600" : ""}`}>
          {n.podrobnosti ? (
            <button
              type="button"
              aria-expanded={odprta}
              onClick={() => setOdprta(!odprta)}
              // cela vrstica je za dotik; ročaj in gumba so nad njo
              className={`${ime} col-start-1 self-end text-left after:absolute after:inset-0 lg:w-full`}
            >
              {n.ime}
            </button>
          ) : (
            <span className={`${ime} col-start-1 self-end lg:w-full`}>{n.ime}</span>
          )}
          <span className="col-start-1 self-start text-base text-gray-600 lg:flex-auto">
            {opis.map((x, i) => (i ? x.charAt(0).toLowerCase() + x.slice(1) : x)).join(", ")}
            {n.podrobnosti && <ChevronDown size={18} aria-hidden className={`ml-1 inline ${odprta ? "rotate-180" : ""}`} />}
          </span>
          <div className="relative col-start-2 row-span-2 row-start-1 flex flex-wrap self-center has-[[role=alert]]:col-span-2 has-[[role=alert]]:col-start-1 has-[[role=alert]]:row-start-3 lg:ml-auto">
            {koncano ? <Check size={26} strokeWidth={2.75} aria-hidden className="mr-3.5 text-green-800 lg:mr-0" /> : n.gumbi}
          </div>
        </div>
      </div>
      {n.podrobnosti && odprta && <div className="pt-2 pb-1">{n.podrobnosti}</div>}
    </div>
  );
}

function PremakljivaVrstica({ n, onemogoceno, admin }: { n: NalogaVTednu; onemogoceno: boolean; admin: boolean }) {
  const B = useB();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: n.id, disabled: onemogoceno });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={isDragging ? "opacity-30" : ""}>
      <Vrstica
        n={n}
        rocaj={
          onemogoceno ? (
            admin && <span className="w-8 shrink-0 lg:w-6" />
          ) : (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`${B.splosno.premakni}: ${n.ime}`}
              className="relative z-[1] flex h-14 w-8 shrink-0 cursor-grab touch-none items-center text-gray-400 active:cursor-grabbing lg:h-11 lg:w-6 lg:self-start"
            >
              <GripVertical size={22} />
            </button>
          )
        }
      />
    </li>
  );
}

const idDneva = (datum: string) => `dan-${datum}`;

function Razdelek({ dan, ids, naloge, admin, skrij }: { dan: Dan; ids: string[]; naloge: Map<string, NalogaVTednu>; admin: boolean; skrij: boolean }) {
  const B = useB();
  const { setNodeRef, isOver } = useDroppable({ id: dan.datum, disabled: !admin || dan.preteklo });
  return (
    <section id={idDneva(dan.datum)} className={`scroll-mt-40 rounded-lg ${skrij ? "max-lg:hidden" : ""} ${isOver ? "bg-green-100" : ""}`}>
      <div className={`flex min-h-14 items-center justify-between gap-2 lg:border-b-4 ${dan.danes ? "lg:border-green-800" : "lg:border-transparent"}`}>
        <h2 className={`min-w-0 font-bold ${dan.danes ? "text-2xl lg:text-xl" : "text-xl"} ${dan.preteklo ? "text-gray-600" : ""}`}>
          <span className="inline-block first-letter:uppercase">{dan.danes ? `${B.plan.pogledDanes}, ${dan.ime}` : dan.ime}</span>
          <span className="ml-2 inline-block text-lg font-normal text-gray-600 lg:ml-0 lg:block lg:text-base">{dan.datumIme}</span>
        </h2>
        {admin && !dan.preteklo && (
          <Link
            href={`/plan/nova?datum=${dan.datum}`}
            aria-label={`${B.plan.dodaj}: ${dan.ime}`}
            title={B.plan.dodaj}
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl text-green-800 active:bg-green-100 lg:h-11 lg:w-11"
          >
            <Plus size={28} aria-hidden />
          </Link>
        )}
      </div>
      {dan.zaprtje.length > 0 && (
        <p className={`mb-2 flex items-center gap-2 rounded-lg px-3 py-2 text-base font-semibold ${dan.zaprto ? "bg-red-100 text-red-900" : "bg-amber-100 text-amber-900"}`}>
          <CalendarOff size={18} className="shrink-0" /> {dan.zaprtje.join("; ")}
        </p>
      )}
      <SortableContext id={dan.datum} items={ids} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="flex flex-col">
          {ids.map((id) => {
            const n = naloge.get(id);
            return n ? <PremakljivaVrstica key={id} n={n} admin={admin} onemogoceno={!admin || dan.preteklo || !premakljiva(n)} /> : null;
          })}
          {ids.length === 0 && <li className="border-t border-gray-300 py-3 text-lg text-gray-600 lg:text-base">{B.plan.prazno}</li>}
        </ul>
      </SortableContext>
    </section>
  );
}

/** Telefon in tablica: dnevi v vrsti, dotik skoči na dan. Ob drsenju ostane na vrhu. */
function VrsticaDni({ dnevi, prejsnji, naslednji, izberi }: { dnevi: Dan[]; prejsnji: string; naslednji: string; izberi: (d: Dan) => void }) {
  const B = useB();
  const puscica = "flex h-14 w-10 shrink-0 items-center justify-center rounded-xl active:bg-gray-100";
  return (
    <nav aria-label={B.plan.dnevi} className="sticky top-16 z-[9] -mx-4 flex gap-1 border-b border-gray-300 bg-white px-2 py-2 lg:hidden">
      <Link href={prejsnji} aria-label={B.plan.prejsnjiTeden} className={puscica}>
        <ChevronLeft size={26} />
      </Link>
      <div className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto">
        {dnevi.map((d) => (
          <button
            key={d.datum}
            type="button"
            onClick={() => izberi(d)}
            aria-label={`${d.ime}, ${d.datumIme}`}
            aria-current={d.danes ? "date" : undefined}
            className={`flex h-14 min-w-9 flex-1 flex-col items-center justify-center rounded-xl leading-tight ${
              d.danes ? "bg-green-800 text-white" : d.preteklo ? "text-gray-600 active:bg-gray-100" : "active:bg-gray-100"
            }`}
          >
            <span className="text-base first-letter:uppercase">{d.kratko}</span>
            <span className="text-lg leading-tight font-bold tabular-nums">{d.stevilka}</span>
          </button>
        ))}
      </div>
      <Link href={naslednji} aria-label={B.plan.naslednjiTeden} className={puscica}>
        <ChevronRight size={26} />
      </Link>
    </nav>
  );
}

/** Teden: na telefonu dan pod dnevom, na računalniku dnevi v stolpcih. Admin naloge premika z vlečenjem. */
export function TedenPlan({
  dnevi,
  nujne,
  admin,
  zapriPretekle,
  prejsnji,
  naslednji,
  children,
}: {
  dnevi: Dan[];
  nujne: NalogaVTednu[];
  admin: boolean;
  /** Tekoči teden: pretekli dnevi so na telefonu skriti, odpre jih dotik v vrstici dni. */
  zapriPretekle: boolean;
  prejsnji: string;
  naslednji: string;
  /** Vsebina med vrstico dni in nalogami (V teku, opozorila). */
  children: React.ReactNode;
}) {
  const B = useB();
  const router = useRouter();
  const naloge = new Map(dnevi.flatMap((d) => d.naloge.map((n) => [n.id, n] as const)));
  const zacetno = Object.fromEntries(dnevi.map((d) => [d.datum, d.naloge.map((n) => n.id)]));
  const [stolpci, setStolpci] = useState<Record<string, string[]>>(zacetno);
  // po osvežitvi s strežnika prevzemi nov vrstni red, odprte vrstice pa ostanejo odprte
  const podpis = JSON.stringify(zacetno);
  const [prej, setPrej] = useState(podpis);
  if (prej !== podpis) {
    setPrej(podpis);
    setStolpci(zacetno);
  }
  const [aktivna, setAktivna] = useState<string | null>(null);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [shranjujem, zacni] = useTransition();
  const [odprtPretekli, setOdprtPretekli] = useState<string | null>(null);
  function izberi(d: Dan) {
    if (zapriPretekle && d.preteklo) flushSync(() => setOdprtPretekli(d.datum));
    document.getElementById(idDneva(d.datum))?.scrollIntoView({ block: "start" });
  }
  const preteklo = new Set(dnevi.filter((d) => d.preteklo).map((d) => d.datum));

  const senzorji = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 400, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const stolpecOd = (id: string) => (id in stolpci ? id : Object.keys(stolpci).find((d) => stolpci[d].includes(id)));

  function obPrehodu({ active, over }: DragOverEvent) {
    if (!over) return;
    const iz = stolpecOd(String(active.id));
    const v = stolpecOd(String(over.id));
    if (!iz || !v || iz === v || preteklo.has(v)) return;
    setStolpci((s) => {
      const cilj = s[v];
      const mesto = over.id in s ? cilj.length : Math.max(0, cilj.indexOf(String(over.id)));
      return {
        ...s,
        [iz]: s[iz].filter((x) => x !== active.id),
        [v]: [...cilj.slice(0, mesto), String(active.id), ...cilj.slice(mesto)],
      };
    });
  }

  function obKoncu({ active, over }: DragEndEvent) {
    setAktivna(null);
    if (!over) return;
    const v = stolpecOd(String(over.id));
    let novo = stolpci;
    if (v && !(over.id in stolpci)) {
      const a = stolpci[v].indexOf(String(active.id));
      const b = stolpci[v].indexOf(String(over.id));
      if (a !== -1 && b !== -1 && a !== b) novo = { ...stolpci, [v]: arrayMove(stolpci[v], a, b) };
    }
    setStolpci(novo);
    const spremembe = Object.keys(novo)
      .filter((d) => novo[d].join() !== zacetno[d].join())
      .map((datum) => ({ datum, ids: novo[datum].filter((id) => !naloge.get(id)?.poznejsiDan) }));
    if (!spremembe.length) return;
    zacni(async () => {
      const r = await razporediNaloge(spremembe);
      setNapaka(r.ok ? null : r.napaka);
      if (!r.ok) setStolpci(zacetno);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <VrsticaDni dnevi={dnevi} prejsnji={prejsnji} naslednji={naslednji} izberi={izberi} />
      {children}
      {shranjujem && <p className="text-lg text-gray-600">{B.plan.shranjujem}</p>}
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      {nujne.length > 0 && (
        <section className="rounded-3xl bg-red-50 px-4 py-1">
          <h2 className="flex min-h-14 items-center text-xl font-bold text-red-700">{B.plan.nujnoNaslov}</h2>
          <ul>
            {nujne.map((n) => (
              <li key={n.id}>
                <Vrstica n={n} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <DndContext
        id="tedenski-plan"
        sensors={senzorji}
        collisionDetection={closestCorners}
        onDragStart={({ active }: DragStartEvent) => setAktivna(String(active.id))}
        onDragOver={obPrehodu}
        onDragEnd={obKoncu}
        onDragCancel={() => {
          setAktivna(null);
          setStolpci(zacetno);
        }}
      >
        <div
          style={{ "--dni": dnevi.length } as React.CSSProperties}
          className="flex flex-col gap-6 lg:grid lg:grid-cols-[repeat(var(--dni),minmax(8.5rem,1fr))] lg:items-start lg:gap-7 lg:overflow-x-auto"
        >
          {dnevi.map((d) => (
            <Razdelek key={d.datum} dan={d} ids={stolpci[d.datum] ?? []} naloge={naloge} admin={admin} skrij={zapriPretekle && d.preteklo && odprtPretekli !== d.datum} />
          ))}
        </div>
        <DragOverlay>
          {aktivna && naloge.get(aktivna) ? <div className="rounded-xl border-2 border-green-800 bg-white p-3 text-lg font-bold">{naloge.get(aktivna)!.ime}</div> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
