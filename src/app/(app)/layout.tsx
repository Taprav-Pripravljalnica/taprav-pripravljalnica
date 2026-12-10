import Link from "next/link";
import { LogIn, LogOut } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { trenutniUporabnik } from "@/lib/seja";
import { odjava } from "../prijava/akcije";
import { Navigacija } from "./navigacija";
import { Opozorilnik } from "@/components/opozorilnik";
import { IzbiraJezika } from "@/components/izbira-jezika";
import { opozorilaCakanja } from "@/lib/izvedbe-streznik";

export default async function AppOgrodje({ children }: LayoutProps<"/">) {
  const B = await besedila();
  const u = await trenutniUporabnik();
  const opozorila = u ? await opozorilaCakanja(u) : null;

  return (
    <div className="flex min-h-dvh flex-col pb-[88px] md:pb-0 md:pl-28">
      <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between gap-3 bg-green-900 px-4 text-white">
        <span className="truncate text-xl font-bold">{B.aplikacija}</span>
        <div className="flex items-center gap-2">
        <IzbiraJezika />
        {u ? (
          <form action={odjava} className="flex items-center gap-2">
            <span className="hidden text-lg sm:inline">{u.ime}</span>
            <button
              type="submit"
              aria-label={`${B.prijava.odjava} (${u.ime})`}
              className="flex min-h-14 items-center gap-2 rounded-xl bg-white/15 px-4 text-lg font-semibold active:bg-white/30"
            >
              <LogOut size={24} /> <span className="hidden sm:inline">{B.prijava.odjava}</span>
            </button>
          </form>
        ) : (
          <Link
            href="/prijava"
            className="flex min-h-14 items-center gap-2 rounded-xl bg-amber-400 px-5 text-lg font-bold text-green-950 active:bg-amber-300"
          >
            <LogIn size={24} /> {B.prijava.gumb}
          </Link>
        )}
        </div>
      </header>

      {opozorila && <Opozorilnik cakajoce={opozorila.cakajoce} casStreznika={opozorila.casStreznika} />}
      <main className="flex flex-1 flex-col p-4">{children}</main>

      <Navigacija vloga={u?.vloga ?? null} pravice={u?.pravice ?? []} />
    </div>
  );
}
