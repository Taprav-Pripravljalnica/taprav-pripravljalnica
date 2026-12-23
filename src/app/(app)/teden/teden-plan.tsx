"use client";

import { useState, useTransition } from "react";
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
import { BookOpen, CalendarOff, ChevronRight, GripVertical, Plus } from "lucide-react";
import { useB } from "@/components/jezik";
import type { StatusNaloge } from "@/lib/podatki/tipi";
import { razporediNaloge } from "../plan-akcije";

export interface NalogaVTednu {
  id: string;
  ime: string;
  recept: boolean;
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
  ime: string;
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
  const stanje = n.status === "odprto" ? (n.oseba ?? B.plan.prosto) : koncano ? (n.oseba ?? B.plan.status.koncano) : [n.oseba, B.plan.status[n.status]].filter(Boolean).join(" · ");
  const glava = `flex min-h-14 items-center gap-2 py-2 ${koncano ? "text-gray-500" : ""}`;
  const besedilo = (
      <span className="flex min-w-0 flex-1 flex-col sm:flex-row sm:items-center sm:justify-between sm:gap-3 lg:flex-col lg:items-start lg:gap-0">
        <span className={`flex items-center gap-1 text-lg leading-tight ${n.moja ? "font-bold" : ""}`}>
          {n.recept && <BookOpen size={18} className="shrink-0 text-green-900" />}
          <span className="min-w-0 break-words">{n.ime}</span>
        </span>
        <span className="text-base text-gray-600 sm:shrink-0 sm:text-right lg:text-left">
          {koncano && "✓ "}
          {[n.kolicina, n.poPotrebi && B.fiksne.poPotrebi.toLowerCase(), stanje].filter(Boolean).join(" · ")}
        </span>
      </span>
  );
  return (
    <div className="flex flex-wrap items-start border-t border-gray-200">
      {rocaj}
      {n.podrobnosti ? (
        <button type="button" aria-expanded={odprta} onClick={() => setOdprta(!odprta)} className={`${glava} min-w-[9rem] flex-1 cursor-pointer text-left xl:min-w-0 xl:basis-1/2`}>
          <ChevronRight size={20} className={`shrink-0 text-gray-500 xl:hidden ${odprta ? "rotate-90" : ""}`} />
          {besedilo}
        </button>
      ) : (
        <div className={`${glava} min-w-[9rem] flex-1 pl-7 xl:min-w-0 xl:basis-1/2 xl:pl-0`}>{besedilo}</div>
      )}
      {/* ozek stolpec: ▶ in ✓ v svoji vrstici desno (osnova besedila ne sme biti 0, sicer ga prekrijeta), besedilo ostane v eni liniji z ročajem */}
      <div className="ml-auto flex xl:w-full xl:justify-end">{n.gumbi}</div>
      {n.podrobnosti && odprta && <div className="order-last w-full pb-3">{n.podrobnosti}</div>}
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
            admin && <span className="w-8 shrink-0 xl:w-5" />
          ) : (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`${B.splosno.premakni}: ${n.ime}`}
              className="flex h-14 w-8 shrink-0 cursor-grab touch-none items-center justify-center text-gray-400 active:cursor-grabbing xl:w-5 xl:justify-start"
            >
              <GripVertical size={22} />
            </button>
          )
        }
      />
    </li>
  );
}

function Razdelek({ dan, ids, naloge, admin, zapri }: { dan: Dan; ids: string[]; naloge: Map<string, NalogaVTednu>; admin: boolean; zapri: boolean }) {
  const B = useB();
  const { setNodeRef, isOver } = useDroppable({ id: dan.datum, disabled: !admin || dan.preteklo });
  const naslov = (
    <h2 className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xl font-bold">
      <span className="inline-block whitespace-nowrap first-letter:uppercase">{dan.ime}</span>
      {/* v 7 stolpcih dan označi samo obroba, da so glave enako visoke */}
      {dan.danes && <span className="rounded-full bg-green-100 px-2 py-0.5 text-sm text-green-900 xl:sr-only">{B.plan.pogledDanes}</span>}
    </h2>
  );
  const vsebina = (
    <SortableContext id={dan.datum} items={ids} strategy={verticalListSortingStrategy}>
      <ul ref={setNodeRef} className="flex flex-col">
        {ids.map((id) => {
          const n = naloge.get(id);
          return n ? <PremakljivaVrstica key={id} n={n} admin={admin} onemogoceno={!admin || dan.preteklo || !premakljiva(n)} /> : null;
        })}
        {ids.length === 0 && <li className="border-t border-gray-200 py-2 text-base text-gray-500">{B.plan.prazno}</li>}
      </ul>
    </SortableContext>
  );
  // danes: obroba + ring namesto debelejše obrobe, da se vsebina ne zamakne za 1 px
  const okvir = `rounded-xl border bg-white px-3 py-1 ${dan.danes ? "border-green-800 ring-1 ring-green-800" : "border-gray-300"} ${isOver ? "ring-4 ring-green-600" : ""}`;
  const oznaka = dan.zaprtje.length > 0 && (
    <p className={`mb-1 flex items-center gap-2 rounded-lg px-2 py-1 text-base font-semibold ${dan.zaprto ? "bg-red-100 text-red-900" : "bg-amber-100 text-amber-900"}`}>
      <CalendarOff size={18} className="shrink-0" /> {dan.zaprtje.join("; ")}
    </p>
  );
  if (zapri && dan.preteklo)
    return (
      <details className={`${okvir} text-gray-500`}>
        <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-2">
          {naslov} <span className="text-base tabular-nums">{ids.length}</span>
        </summary>
        {oznaka}
        {vsebina}
      </details>
    );
  return (
    <section className={okvir}>
      <div className="flex min-h-14 items-center justify-between gap-2">
        {naslov}
        {admin && !dan.preteklo && (
          <Link href={`/plan/nova?datum=${dan.datum}`} aria-label={`${B.plan.dodaj} ${dan.ime}`} className="-mr-2 flex h-14 min-w-14 shrink-0 items-center justify-center gap-1 px-2 text-base text-green-900">
            {/* v 7 ozkih stolpcih samo +, sicer se napis lomi */}
            <Plus size={22} aria-hidden /> <span className="xl:sr-only">{B.plan.dodaj}</span>
          </Link>
        )}
      </div>
      {oznaka}
      {vsebina}
    </section>
  );
}

/** Teden, dan pod dnevom. Admin naloge premika z vlečenjem. */
export function TedenPlan({ dnevi, nujne, admin, zapriPretekle }: { dnevi: Dan[]; nujne: NalogaVTednu[]; admin: boolean; zapriPretekle: boolean }) {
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
    <div className="flex flex-col gap-3">
      {shranjujem && <p className="text-lg text-gray-600">{B.plan.shranjujem}</p>}
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
      {nujne.length > 0 && (
        <section className="rounded-xl border-2 border-red-600 bg-red-50 px-3 py-1">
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
        <div className="flex flex-col gap-3 lg:grid lg:grid-cols-[repeat(auto-fit,minmax(15rem,1fr))] xl:grid-cols-7 lg:items-start">
          {dnevi.map((d) => (
            <Razdelek key={d.datum} dan={d} ids={stolpci[d.datum] ?? []} naloge={naloge} admin={admin} zapri={zapriPretekle} />
          ))}
        </div>
        <DragOverlay>
          {aktivna && naloge.get(aktivna) ? <div className="rounded-xl border-2 border-green-800 bg-white p-3 text-lg">{naloge.get(aktivna)!.ime}</div> : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
