import Link from "next/link";
import { BarChart3, ChevronRight, Repeat, Settings, Tag, Users, Wheat } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { zahtevajAdmina } from "@/lib/seja";

export default async function Admin() {
  const B = await besedila();
  await zahtevajAdmina();
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.zavihki.admin}</h1>
      <Link
        href="/admin/uporabniki"
        className="flex min-h-[72px] items-center gap-4 rounded-xl border border-gray-300 p-4 active:bg-green-50"
      >
        <Users size={32} className="text-green-900" />
        <span className="flex flex-1 flex-col">
          <span className="text-xl font-bold">{B.admin.uporabniki}</span>
          <span className="text-gray-600">{B.admin.uporabnikiOpis}</span>
        </span>
        <ChevronRight size={28} />
      </Link>
      <Link
        href="/admin/surovine"
        className="flex min-h-[72px] items-center gap-4 rounded-xl border border-gray-300 p-4 active:bg-green-50"
      >
        <Wheat size={32} className="text-green-900" />
        <span className="flex flex-1 flex-col">
          <span className="text-xl font-bold">{B.admin.surovine}</span>
          <span className="text-gray-600">{B.admin.surovineOpis}</span>
        </span>
        <ChevronRight size={28} />
      </Link>
      <Link
        href="/admin/nastavitve"
        className="flex min-h-[72px] items-center gap-4 rounded-xl border border-gray-300 p-4 active:bg-green-50"
      >
        <Settings size={32} className="text-green-900" />
        <span className="flex flex-1 flex-col">
          <span className="text-xl font-bold">{B.admin.nastavitve}</span>
          <span className="text-gray-600">{B.admin.nastavitveOpis}</span>
        </span>
        <ChevronRight size={28} />
      </Link>
      <Link
        href="/admin/ceniki"
        className="flex min-h-[72px] items-center gap-4 rounded-xl border border-gray-300 p-4 active:bg-green-50"
      >
        <Tag size={32} className="text-green-900" />
        <span className="flex flex-1 flex-col">
          <span className="text-xl font-bold">{B.admin.ceniki}</span>
          <span className="text-gray-600">{B.admin.cenikiOpis}</span>
        </span>
        <ChevronRight size={28} />
      </Link>
      <Link
        href="/admin/promet"
        className="flex min-h-[72px] items-center gap-4 rounded-xl border border-gray-300 p-4 active:bg-green-50"
      >
        <BarChart3 size={32} className="text-green-900" />
        <span className="flex flex-1 flex-col">
          <span className="text-xl font-bold">{B.admin.promet}</span>
          <span className="text-gray-600">{B.admin.prometOpis}</span>
        </span>
        <ChevronRight size={28} />
      </Link>
      <Link
        href="/admin/fiksne"
        className="flex min-h-[72px] items-center gap-4 rounded-xl border border-gray-300 p-4 active:bg-green-50"
      >
        <Repeat size={32} className="text-green-900" />
        <span className="flex flex-1 flex-col">
          <span className="text-xl font-bold">{B.admin.fiksne}</span>
          <span className="text-gray-600">{B.admin.fiksneOpis}</span>
        </span>
        <ChevronRight size={28} />
      </Link>
    </section>
  );
}
