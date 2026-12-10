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
      <header className="sticky top-0 z-10 flex min-h-20 items-center justify-between gap-3 border-b-2 border-gray-100 bg-white px-4 text-gray-800">
        <span className="flex min-w-0 flex-col items-start leading-none">
          <span className="bg-black px-3 py-1 font-display text-2xl font-extrabold uppercase tracking-wide text-[#ffc20e] [clip-path:polygon(0_0,100%_12%,100%_88%,0_100%)]">
            Taprav
          </span>
          <span className="mt-1 truncate font-display text-base font-bold uppercase">{B.aplikacija}</span>
        </span>
        <div className="flex items-center gap-2">
        <IzbiraJezika />
        {u ? (
          <form action={odjava} className="flex items-center gap-2">
            <span className="hidden text-lg sm:inline">{u.ime}</span>
            <button
              type="submit"
              aria-label={`${B.prijava.odjava} (${u.ime})`}
              className="flex min-h-14 items-center gap-2 rounded-xl bg-gray-100 px-4 text-lg font-semibold active:bg-gray-200"
            >
              <LogOut size={24} /> <span className="hidden sm:inline">{B.prijava.odjava}</span>
            </button>
          </form>
        ) : (
          <Link
            href="/prijava"
            className="flex min-h-14 items-center gap-2 rounded-xl bg-black px-5 text-lg font-bold text-white active:bg-gray-700"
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
