import Link from "next/link";
import { LogIn, LogOut } from "lucide-react";
import { B } from "@/lib/besedila";
import { trenutniUporabnik } from "@/lib/seja";
import { odjava } from "../prijava/akcije";
import { Navigacija } from "./navigacija";
import { Opozorilnik } from "@/components/opozorilnik";
import { opozorilaCakanja } from "@/lib/izvedbe-streznik";

export default async function AppOgrodje({ children }: LayoutProps<"/">) {
  const u = await trenutniUporabnik();
  const opozorila = u ? await opozorilaCakanja(u) : null;

  return (
    <div className="flex min-h-dvh flex-col pb-[88px] md:pb-0 md:pl-28">
      <header className="sticky top-0 z-10 flex min-h-16 items-center justify-between gap-3 bg-green-900 px-4 text-white">
        <span className="text-xl font-bold">{B.aplikacija}</span>
        {u ? (
          <form action={odjava} className="flex items-center gap-3">
            <span className="text-lg">{u.ime}</span>
            <button
              type="submit"
              className="flex min-h-14 items-center gap-2 rounded-xl bg-white/15 px-4 text-lg font-semibold active:bg-white/30"
            >
              <LogOut size={24} /> {B.prijava.odjava}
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
      </header>

      {opozorila && <Opozorilnik cakajoce={opozorila.cakajoce} casStreznika={opozorila.casStreznika} />}
      <main className="flex flex-1 flex-col p-4">{children}</main>

      <Navigacija vloga={u?.vloga ?? null} />
    </div>
  );
}
