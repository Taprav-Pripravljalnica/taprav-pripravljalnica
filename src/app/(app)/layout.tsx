import { trenutniUporabnik } from "@/lib/seja";
import { Navigacija } from "./navigacija";
import { Opozorilnik } from "@/components/opozorilnik";
import { Glava } from "./glava";
import { opozorilaCakanja } from "@/lib/izvedbe-streznik";

export default async function AppOgrodje({ children }: LayoutProps<"/">) {
  const u = await trenutniUporabnik();
  const opozorila = u ? await opozorilaCakanja(u) : null;

  return (
    <div className="flex min-h-dvh flex-col pb-[calc(env(safe-area-inset-bottom)+5.5rem)] lg:pb-0 lg:pl-28">
      <Glava prijavljen={!!u} ime={u?.ime} />

      {opozorila && <Opozorilnik cakajoce={opozorila.cakajoce} casStreznika={opozorila.casStreznika} />}
      <main className="flex flex-1 flex-col p-4">{children}</main>

      <Navigacija vloga={u?.vloga ?? null} pravice={u?.pravice ?? []} />
    </div>
  );
}
