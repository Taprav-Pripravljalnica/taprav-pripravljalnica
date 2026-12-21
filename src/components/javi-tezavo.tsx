"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { CheckCircle2, MessageSquareWarning } from "lucide-react";
import { javiTezavoAkcija } from "@/app/tezave-akcije";
import { useB } from "@/components/jezik";
import { ciljDotika, opisElementa, zabeleziNapako, zadnjeNapake } from "@/lib/tezave";

interface Oznaceno {
  element: string | null; // null = ves zaslon
  pot: string | null;
  okvir: DOMRect | null;
}

const drugotni = "min-h-14 rounded-xl bg-gray-200 px-4 text-lg font-semibold";

/** Odprto okno (<dialog>) leži nad vsem in zunaj njega se ne da pritisniti, zato mora jeziček vanj. */
function useOdprtoOkno() {
  const [okno, setOkno] = useState<Element | null>(null);
  useEffect(() => {
    const najdi = () => setOkno([...document.querySelectorAll("dialog[open]")].filter((d) => !d.closest("[data-javi-tezavo]")).at(-1) ?? null);
    najdi();
    const opazovalec = new MutationObserver(najdi);
    opazovalec.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["open"] });
    return () => opazovalec.disconnect();
  }, []);
  return okno;
}

/** Jeziček na robu → dotik dela, ki je narobe → stavek → pošlji; uporabnik ostane na istem mestu. */
export function JaviTezavo() {
  const B = useB();
  const [korak, setKorak] = useState<"mirno" | "kaze" | "hvala">("mirno");
  const [oznaceno, setOznaceno] = useState<Oznaceno | null>(null);
  const okno = useOdprtoOkno();

  useEffect(() => {
    const napaka = (e: ErrorEvent) => zabeleziNapako(e.error ?? e.message);
    const zavrnitev = (e: PromiseRejectionEvent) => zabeleziNapako(e.reason);
    window.addEventListener("error", napaka);
    window.addEventListener("unhandledrejection", zavrnitev);
    return () => {
      window.removeEventListener("error", napaka);
      window.removeEventListener("unhandledrejection", zavrnitev);
    };
  }, []);

  useEffect(() => {
    if (korak !== "hvala") return;
    const t = setTimeout(() => setKorak("mirno"), 2000);
    return () => clearTimeout(t);
  }, [korak]);

  function oznaci(e: React.MouseEvent) {
    // elementsFromPoint najde tudi onemogočen gumb, ki sam dotika ne sporoči
    const zadet = document.elementsFromPoint(e.clientX, e.clientY).find((x) => !x.closest("[data-javi-tezavo]"));
    setOznaceno(
      zadet ? { ...opisElementa(zadet, B.tezave.vrste), okvir: ciljDotika(zadet).getBoundingClientRect() } : { element: null, pot: null, okvir: null },
    );
    setKorak("mirno");
  }

  const vsebina = (
    <div data-javi-tezavo>
      {korak === "mirno" && !oznaceno && (
        <button
          type="button"
          aria-label={B.tezave.gumb}
          title={B.tezave.gumb}
          onClick={() => setKorak("kaze")}
          // 24 px na telefonu: širši bi med receptom prekril grame ob desnem robu
          className="fixed top-1/2 right-0 z-[70] flex h-14 w-6 md:w-8 -translate-y-1/2 items-center justify-center rounded-l-xl border border-r-0 border-gray-300 bg-white text-gray-600 active:bg-gray-100"
        >
          <MessageSquareWarning size={18} strokeWidth={1.75} aria-hidden />
        </button>
      )}

      {korak === "kaze" && (
        // Plast prestreže dotik, da se gumb pod prstom (npr. »Končaj«) ne sproži.
        <div className="fixed inset-0 z-[70] cursor-crosshair" onClick={oznaci} onKeyDown={(e) => e.key === "Escape" && setKorak("mirno")}>
          <div
            className="flex flex-wrap items-center gap-2 border-b border-gray-300 bg-white p-3 pt-[max(0.75rem,env(safe-area-inset-top))]"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="min-w-full flex-1 text-xl font-semibold md:min-w-0">{B.tezave.pokazi}</p>
            <button
              type="button"
              autoFocus
              onClick={() => {
                setOznaceno({ element: null, pot: null, okvir: null });
                setKorak("mirno");
              }}
              className={`${drugotni} flex-1 md:flex-none`}
            >
              {B.tezave.vesZaslon}
            </button>
            <button type="button" onClick={() => setKorak("mirno")} className={`${drugotni} flex-1 md:flex-none`}>
              {B.splosno.preklici}
            </button>
          </div>
        </div>
      )}

      {oznaceno && (
        <Okno
          oznaceno={oznaceno}
          zapri={(poslano) => {
            setOznaceno(null);
            setKorak(poslano ? "hvala" : "mirno");
          }}
        />
      )}

      {korak === "hvala" && (
        <p
          role="status"
          className="fixed top-[max(1rem,env(safe-area-inset-top))] left-1/2 z-[70] flex -translate-x-1/2 items-center gap-2 rounded-xl border border-green-200 bg-green-100 p-3 text-lg font-semibold whitespace-nowrap text-green-900"
        >
          <CheckCircle2 size={24} aria-hidden /> {B.tezave.hvala}
        </p>
      )}
    </div>
  );
  return okno ? createPortal(vsebina, okno) : vsebina;
}

function Okno({ oznaceno, zapri }: { oznaceno: Oznaceno; zapri: (poslano: boolean) => void }) {
  const B = useB();
  const [opis, setOpis] = useState("");
  const [posiljam, setPosiljam] = useState(false);
  const [napaka, setNapaka] = useState(false);

  async function poslji() {
    setPosiljam(true);
    setNapaka(false);
    const r = await javiTezavoAkcija({
      opis,
      zaslon: location.pathname + location.search,
      element: oznaceno.element,
      elementPot: oznaceno.pot,
      naprava: navigator.userAgent,
      velikost: `${innerWidth}x${innerHeight}`,
      napake: zadnjeNapake(),
    }).catch(() => null); // ni povezave ali je objavljena nova različica: besedilo ostane
    setPosiljam(false);
    if (r?.ok) zapri(true);
    else setNapaka(true);
  }

  const o = oznaceno.okvir;
  return (
    <>
      {o && (
        <div
          className="pointer-events-none fixed z-[70] rounded-xl border-4 border-red-600"
          style={{ left: o.left - 4, top: o.top - 4, width: o.width + 8, height: o.height + 8 }}
        />
      )}
      <dialog
        ref={(d) => {
          if (d && !d.open) d.showModal();
        }}
        aria-label={B.tezave.gumb}
        aria-modal="true"
        // Ne čakamo na »close«: ta pride z zamikom, vmes bi dotik padel na stran pod oknom.
        onCancel={(e) => {
          e.preventDefault();
          if (!posiljam) zapri(false);
        }}
        onClose={() => zapri(false)}
        className="mx-auto mt-auto mb-0 w-full max-w-xl rounded-t-3xl bg-white p-4 backdrop:bg-black/30 md:mb-auto md:rounded-3xl"
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            poslji();
          }}
        >
          <p className="text-lg break-words text-gray-600">{oznaceno.element ?? B.tezave.vesZaslon}</p>
          <label className="flex flex-col gap-1 text-xl font-semibold">
            {B.tezave.kaj}
            <textarea
              autoFocus
              rows={3}
              maxLength={2000}
              value={opis}
              onChange={(e) => setOpis(e.target.value)}
              className="rounded-xl border border-gray-300 p-3 text-lg font-normal"
            />
          </label>
          {napaka && (
            <p role="alert" className="rounded-lg bg-red-100 p-3 text-lg font-semibold text-red-900">
              {B.tezave.niPoslano}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" disabled={posiljam} onClick={() => zapri(false)} className={`${drugotni} disabled:opacity-40`}>
              {B.splosno.preklici}
            </button>
            <button
              type="submit"
              disabled={posiljam || !opis.trim()}
              className="min-h-14 rounded-xl bg-green-800 px-6 text-lg font-bold text-white disabled:opacity-40"
            >
              {posiljam ? B.tezave.posiljam : B.tezave.poslji}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
