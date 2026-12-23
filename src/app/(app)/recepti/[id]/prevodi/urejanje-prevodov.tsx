"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Save } from "lucide-react";
import { useB } from "@/components/jezik";
import type { PrevodRecepta, Recept } from "@/lib/podatki/tipi";
import { shraniPrevodeAkcija } from "../../akcije";

type Stanje = Required<Omit<PrevodRecepta, "koraki">> & { koraki: { besedilo: string; kkt: string[] }[] };

function zacetno(r: Recept, jezik: "en"): Stanje {
  const p = r.prevodi?.[jezik] ?? {};
  const s = (a: string[] | undefined, n: number) => Array.from({ length: n }, (_, i) => a?.[i] ?? "");
  return {
    ime: p.ime ?? "",
    kategorija: p.kategorija ?? "",
    shranjevanje: p.shranjevanje ?? "",
    pripomocki: s(p.pripomocki, r.pripomocki.length),
    kktPredZacetkom: s(p.kktPredZacetkom, r.kktPredZacetkom.length),
    embalaza: s(p.embalaza, r.embalaza.length),
    koraki: r.koraki.map((k, i) => ({ besedilo: p.koraki?.[i]?.besedilo ?? "", kkt: s(p.koraki?.[i]?.kkt, k.kkt.length) })),
  };
}

const polje = "min-h-10 w-full rounded-xl border border-gray-300 px-3 py-2 text-lg";

/** Vrstica: slovenski izvirnik (siv) + polje za prevod. */
function Vrstica({ izvirnik, vrednost, onChange, dolgo }: { izvirnik: string; vrednost: string; onChange: (v: string) => void; dolgo?: boolean }) {
  return (
    <div className="grid gap-1 md:grid-cols-2 md:gap-3">
      <div className="rounded-xl bg-gray-100 px-3 py-2 text-lg text-gray-700">{izvirnik}</div>
      {dolgo ? (
        <textarea value={vrednost} onChange={(e) => onChange(e.target.value)} rows={3} aria-label={izvirnik} className={polje} />
      ) : (
        <input value={vrednost} onChange={(e) => onChange(e.target.value)} aria-label={izvirnik} className={polje} />
      )}
    </div>
  );
}

function Razdelek({ naslov, children }: { naslov: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-xl border border-gray-300 p-4">
      <h2 className="text-xl font-bold">{naslov}</h2>
      {children}
    </section>
  );
}

export function UrejanjePrevodov({ recept: r, jezik }: { recept: Recept; jezik: "en" }) {
  const B = useB();
  const router = useRouter();
  const [s, setS] = useState<Stanje>(() => zacetno(r, jezik));
  const [napake, setNapake] = useState<string[]>([]);
  const [shranjeno, setShranjeno] = useState(false);
  const [poteka, zacni] = useTransition();
  const seznam = (k: "pripomocki" | "kktPredZacetkom" | "embalaza", i: number, v: string) =>
    setS((x) => ({ ...x, [k]: x[k].map((y, j) => (j === i ? v : y)) }));
  const korak = (i: number, f: (k: Stanje["koraki"][number]) => Stanje["koraki"][number]) =>
    setS((x) => ({ ...x, koraki: x.koraki.map((k, j) => (j === i ? f(k) : k)) }));

  const shrani = () =>
    zacni(async () => {
      const rez = await shraniPrevodeAkcija(r.id, jezik, s);
      if (!rez.ok) {
        setNapake(rez.napake);
        setShranjeno(false);
        return;
      }
      setNapake([]);
      setShranjeno(true);
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-4 pb-28">
      <div className="hidden gap-3 text-lg font-bold text-gray-600 md:grid md:grid-cols-2">
        <span>{B.prevodi.izvirnik}</span>
        <span>{B.jezik.imena[jezik]}</span>
      </div>
      <Razdelek naslov={B.prevodi.imeRecepta}>
        <Vrstica izvirnik={r.ime} vrednost={s.ime} onChange={(v) => setS({ ...s, ime: v })} />
        {r.kategorija && <Vrstica izvirnik={r.kategorija} vrednost={s.kategorija} onChange={(v) => setS({ ...s, kategorija: v })} />}
        {r.shranjevanje && <Vrstica izvirnik={r.shranjevanje} vrednost={s.shranjevanje} onChange={(v) => setS({ ...s, shranjevanje: v })} />}
      </Razdelek>
      {r.pripomocki.length > 0 && (
        <Razdelek naslov={B.prevodi.pripomocki}>
          {r.pripomocki.map((x, i) => (
            <Vrstica key={i} izvirnik={x} vrednost={s.pripomocki[i]} onChange={(v) => seznam("pripomocki", i, v)} />
          ))}
        </Razdelek>
      )}
      {r.kktPredZacetkom.length > 0 && (
        <Razdelek naslov={B.prevodi.kktPred}>
          {r.kktPredZacetkom.map((x, i) => (
            <Vrstica key={i} izvirnik={x} vrednost={s.kktPredZacetkom[i]} onChange={(v) => seznam("kktPredZacetkom", i, v)} />
          ))}
        </Razdelek>
      )}
      {r.embalaza.length > 0 && (
        <Razdelek naslov={B.prevodi.embalaza}>
          {r.embalaza.map((e, i) => (
            <Vrstica key={i} izvirnik={e.ime} vrednost={s.embalaza[i]} onChange={(v) => seznam("embalaza", i, v)} />
          ))}
        </Razdelek>
      )}
      {r.koraki.map((k, i) => (
        <Razdelek key={i} naslov={B.prevodi.korak(i + 1)}>
          <Vrstica dolgo izvirnik={k.besedilo} vrednost={s.koraki[i].besedilo} onChange={(v) => korak(i, (x) => ({ ...x, besedilo: v }))} />
          {k.kkt.map((t, j) => (
            <Vrstica
              key={j}
              izvirnik={`${B.prevodi.kkt}: ${t}`}
              vrednost={s.koraki[i].kkt[j]}
              onChange={(v) => korak(i, (x) => ({ ...x, kkt: x.kkt.map((y, m) => (m === j ? v : y)) }))}
            />
          ))}
        </Razdelek>
      ))}

      {napake.length > 0 && (
        <div className="rounded-xl bg-red-100 p-4 text-lg text-red-900">
          <ul className="list-disc pl-6">
            {napake.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </div>
      )}
      {shranjeno && (
        <p className="flex items-center gap-2 rounded-xl bg-green-100 p-3 text-lg font-semibold text-green-900">
          <CheckCircle2 size={24} /> {B.prevodi.shranjeno}
        </p>
      )}

      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-10 border-t border-gray-300 bg-white p-3 lg:bottom-0 lg:left-28">
        <button
          type="button"
          onClick={shrani}
          disabled={poteka}
          className="flex min-h-11 w-full items-center justify-center gap-3 rounded-2xl bg-green-800 text-2xl font-bold text-white disabled:opacity-40"
        >
          <Save size={28} /> {B.prevodi.shrani}
        </button>
      </div>
    </div>
  );
}
