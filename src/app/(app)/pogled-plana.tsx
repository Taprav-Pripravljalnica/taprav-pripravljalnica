import Link from "next/link";
import { besedila } from "@/lib/jezik";

/** Preklop med dnevnim in tedenskim pogledom plana. */
export async function PogledPlana({ aktiven }: { aktiven: "danes" | "teden" }) {
  const B = await besedila();
  const gumb = (a: boolean) =>
    `flex min-h-14 flex-1 items-center justify-center border-b-2 px-4 text-lg font-bold ${a ? "border-green-800 text-green-900" : "border-transparent text-gray-600"}`;
  return (
    <nav className="flex w-full border-b border-gray-300 bg-transparent md:max-w-xs" aria-label={B.splosno.pogledPlana}>
      <Link href="/" className={gumb(aktiven === "danes")} aria-current={aktiven === "danes" ? "page" : undefined}>
        {B.plan.pogledDanes}
      </Link>
      <Link href="/teden" className={gumb(aktiven === "teden")} aria-current={aktiven === "teden" ? "page" : undefined}>
        {B.plan.pogledTeden}
      </Link>
    </nav>
  );
}
