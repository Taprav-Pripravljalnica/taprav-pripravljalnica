import { zahtevajPrijavo } from "@/lib/seja";
import { opozorilaCakanja } from "@/lib/izvedbe-streznik";
import { Opozorilnik } from "@/components/opozorilnik";

// Izvedba recepta je celozaslonska: brez glave in spodnje vrstice.
// Opozorilo se pokaže, ko poteče čakanje druge naloge.
export default async function IzvedbaOgrodje({ children }: LayoutProps<"/izvedba">) {
  const u = await zahtevajPrijavo("/moje-naloge");
  const { cakajoce, casStreznika } = await opozorilaCakanja(u);
  return (
    <div className="delovni flex h-dvh flex-col overflow-y-auto bg-background">
      <Opozorilnik cakajoce={cakajoce} casStreznika={casStreznika} />
      {children}
    </div>
  );
}
