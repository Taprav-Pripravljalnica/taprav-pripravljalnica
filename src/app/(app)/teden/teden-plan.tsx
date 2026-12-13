"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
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
import { BookOpen, GripVertical, Pencil, Plus, Repeat } from "lucide-react";
import { useB } from "@/components/jezik";
import type { StatusNaloge } from "@/lib/podatki/tipi";
import { razporediNaloge } from "../plan-akcije";

export interface NalogaVTednu {
  id: string;
  ime: string;
  recept: boolean;
  kolicina: string | null;
  opomba: string | null;
  status: StatusNaloge;
  oseba: string | null;
  fiksna: boolean;
}

interface Dan {
  datum: string;
  ime: string;
  preteklo: boolean;
  danes: boolean;
  naloge: NalogaVTednu[];
}

const BARVE: Record<StatusNaloge, string> = {
  odprto: "border-gray-300 bg-white",
  prevzeto: "border-green-400 bg-green-50",
  v_delu: "border-green-700 bg-green-50",
  na_cakanju: "border-amber-500 bg-amber-50",
  koncano: "border-gray-200 bg-gray-50 text-gray-500",
};

const premakljiva = (n: NalogaVTednu) => n.status === "odprto" || n.status === "prevzeto";

function Kartica({ n, rocaj, uredi }: { n: NalogaVTednu; rocaj?: React.ReactNode; uredi?: boolean }) {
  const B = useB();
  return (
    <div className={`flex gap-2 rounded-xl border-2 p-3 ${BARVE[n.status]}`}>
      {rocaj}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex items-start gap-1 text-lg font-bold leading-tight">
          {n.recept && <BookOpen size={18} className="mt-1 shrink-0 text-green-900" />}
          <span className="min-w-0 break-words">{n.ime}</span>
        </span>
        {n.recept && <span className="text-sm text-gray-700">{n.kolicina ?? B.plan.brezKolicine}</span>}
        {n.opomba && <span className="text-sm italic text-gray-700">{n.opomba}</span>}
        <span className="flex flex-wrap items-center gap-x-2 text-sm font-semibold">
          <span>{B.plan.status[n.status]}</span>
          {n.oseba && <span className="text-green-900">· {n.oseba}</span>}
          {n.fiksna && (
            <span className="flex items-center gap-1 text-gray-500" title={B.plan.fiksna}>
              <Repeat size={14} /> {B.plan.fiksna}
            </span>
          )}
        </span>
        {uredi && n.recept && premakljiva(n) && (
          <Link href={`/plan/${n.id}`} className="flex min-h-14 items-center gap-1 self-start text-sm font-semibold text-green-900 underline">
            <Pencil size={14} /> {B.plan.kolicina}
          </Link>
        )}
      </div>
    </div>
  );
}

function PremakljivaKartica({ n, onemogoceno, admin }: { n: NalogaVTednu; onemogoceno: boolean; admin: boolean }) {
  const B = useB();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: n.id, disabled: onemogoceno });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={isDragging ? "opacity-30" : ""}>
      <Kartica
        n={n}
        uredi={admin}
        rocaj={
          onemogoceno ? undefined : (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={`${B.splosno.premakni}: ${n.ime}`}
              className="flex w-8 shrink-0 cursor-grab touch-none items-center justify-center rounded-lg bg-black/5 active:cursor-grabbing"
            >
              <GripVertical size={22} />
            </button>
          )
        }
      />
    </li>
  );
}

/** Vikend in nedelja imata svojo podlago. */
const podlagaDneva = (datum: string) => {
  const d = new Date(`${datum}T12:00:00Z`).getUTCDay();
  return d === 0 ? "bg-nedelja" : d === 6 ? "bg-vikend" : "bg-gray-100";
};

function Stolpec({ dan, ids, naloge, admin }: { dan: Dan; ids: string[]; naloge: Map<string, NalogaVTednu>; admin: boolean }) {
  const B = useB();
  const { setNodeRef, isOver } = useDroppable({ id: dan.datum, disabled: !admin || dan.preteklo });
  return (
    <section
      className={`flex min-w-0 flex-col gap-2 rounded-xl p-2 ${dan.danes ? "bg-green-100" : podlagaDneva(dan.datum)} ${isOver ? "ring-4 ring-green-600" : ""} ${dan.preteklo ? "opacity-80" : ""}`}
    >
      <h2 className={`flex items-center justify-between gap-1 rounded-md px-1 text-lg font-bold first-letter:uppercase ${new Date(`${dan.datum}T12:00:00Z`).getUTCDay() === 6 ? "bg-vikend-glava" : ""}`}>
        <span>{dan.ime}</span>
        {admin && !dan.preteklo && (
          <Link href={`/plan/nova?datum=${dan.datum}`} aria-label={`${B.plan.dodaj} ${dan.ime}`} className="flex h-14 w-14 items-center justify-center rounded-lg bg-white text-green-900">
            <Plus size={22} />
          </Link>
        )}
      </h2>
      <SortableContext id={dan.datum} items={ids} strategy={verticalListSortingStrategy}>
        <ul ref={setNodeRef} className="flex min-h-14 flex-col gap-2">
          {ids.map((id) => {
            const n = naloge.get(id)!;
            return <PremakljivaKartica key={id} n={n} admin={admin} onemogoceno={!admin || dan.preteklo || !premakljiva(n)} />;
          })}
          {ids.length === 0 && <li className="px-1 text-base text-gray-500">{B.plan.prazno}</li>}
        </ul>
      </SortableContext>
    </section>
  );
}

/** Teden v 7 stolpcih (računalnik/tablica) ali dan pod dnevom (telefon). */
export function TedenPlan({ dnevi, admin }: { dnevi: Dan[]; admin: boolean }) {
  const B = useB();
  const router = useRouter();
  const naloge = new Map(dnevi.flatMap((d) => d.naloge.map((n) => [n.id, n] as const)));
  const zacetno = Object.fromEntries(dnevi.map((d) => [d.datum, d.naloge.map((n) => n.id)]));
  const [stolpci, setStolpci] = useState<Record<string, string[]>>(zacetno);
  const [aktivna, setAktivna] = useState<string | null>(null);
  const [napaka, setNapaka] = useState<string | null>(null);
  const [shranjujem, zacni] = useTransition();
  const preteklo = new Set(dnevi.filter((d) => d.preteklo).map((d) => d.datum));

  const senzorji = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 8 } }),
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
      .map((datum) => ({ datum, ids: novo[datum] }));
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
      {admin && <p className="text-lg text-gray-600">{shranjujem ? B.plan.shranjujem : B.plan.premakniNamig}</p>}
      {napaka && <p className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">{napaka}</p>}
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
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
          {dnevi.map((d) => (
            <Stolpec key={d.datum} dan={d} ids={stolpci[d.datum]} naloge={naloge} admin={admin} />
          ))}
        </div>
        <DragOverlay>{aktivna ? <Kartica n={naloge.get(aktivna)!} /> : null}</DragOverlay>
      </DndContext>
    </div>
  );
}
