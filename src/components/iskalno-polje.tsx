"use client";

import { Search } from "lucide-react";

/** Edino iskalno polje v aplikaciji; zadetke vedno računaj z `isci` iz `@/lib/iskanje`. */
export function IskalnoPolje({
  vrednost,
  naSpremembo,
  besedilo,
  className = "",
}: {
  vrednost: string;
  naSpremembo: (v: string) => void;
  besedilo: string;
  className?: string;
}) {
  return (
    // nikoli ožje od 16rem: sosednji gumbi in kljukice gredo raje v novo vrstico
    <div className={`relative min-w-[min(100%,16rem)] ${className}`}>
      <Search size={22} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-gray-500" aria-hidden />
      <input
        type="search"
        enterKeyHint="search"
        data-iskanje
        value={vrednost}
        onChange={(e) => naSpremembo(e.target.value)}
        // »Išči« na tipkovnici jo zapre
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        aria-label={besedilo}
        placeholder={besedilo}
        className="min-h-14 w-full rounded-xl border border-gray-300 pr-3 pl-11 text-xl lg:min-h-10 lg:text-lg"
      />
    </div>
  );
}
