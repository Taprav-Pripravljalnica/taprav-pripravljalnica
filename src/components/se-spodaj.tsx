"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { useB } from "./jezik";

/**
 * Znak »Še spodaj«, dokler se to mesto v vsebini ne vidi. Postavi ga na konec tistega,
 * kar je treba videti. `odmik` = višina pritrjene vrstice, ki prekriva dno zaslona.
 */
export function SeSpodaj({ odmik = 0 }: { odmik?: number }) {
  const B = useB();
  const konec = useRef<HTMLDivElement>(null);
  const [skrito, setSkrito] = useState(false);

  useEffect(() => {
    const o = new IntersectionObserver(
      ([e]) => setSkrito(!e.isIntersecting && e.boundingClientRect.top > 0),
      { rootMargin: `0px 0px -${odmik}px 0px` },
    );
    o.observe(konec.current!);
    return () => o.disconnect();
  }, [odmik]);

  return (
    <>
      {/* višina 0: pojav znaka ne premakne vsebine */}
      <div className="sticky z-10 h-0 shrink-0" style={{ bottom: odmik ? `calc(${odmik}px + env(safe-area-inset-bottom))` : 0 }}>
        {skrito && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-center bg-gradient-to-t from-background to-transparent pt-8">
            <button
              type="button"
              onClick={() => konec.current?.scrollIntoView({ behavior: "smooth", block: "end" })}
              className="pointer-events-auto flex min-h-14 items-center gap-2 rounded-full border border-gray-300 bg-white px-6 text-lg font-semibold text-green-900 shadow-md"
            >
              {B.izvedba.seSpodaj} <ChevronDown size={24} aria-hidden />
            </button>
          </div>
        )}
      </div>
      <div ref={konec} className="h-px shrink-0 scroll-mb-24" />
    </>
  );
}
