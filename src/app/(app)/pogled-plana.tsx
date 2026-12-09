import Link from "next/link";
import { B } from "@/lib/besedila";

/** Preklop med dnevnim in tedenskim pogledom plana. */
export function PogledPlana({ aktiven }: { aktiven: "danes" | "teden" }) {
  const gumb = (a: boolean) =>
    `flex min-h-12 flex-1 items-center justify-center rounded-lg px-4 text-lg font-bold ${a ? "bg-green-800 text-white" : "text-gray-700"}`;
  return (
    <nav className="flex w-full max-w-xs rounded-xl bg-gray-200 p-1" aria-label="Pogled plana">
      <Link href="/" className={gumb(aktiven === "danes")} aria-current={aktiven === "danes" ? "page" : undefined}>
        {B.plan.pogledDanes}
      </Link>
      <Link href="/teden" className={gumb(aktiven === "teden")} aria-current={aktiven === "teden" ? "page" : undefined}>
        {B.plan.pogledTeden}
      </Link>
    </nav>
  );
}
