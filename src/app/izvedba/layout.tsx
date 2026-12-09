import { zahtevajPrijavo } from "@/lib/seja";

// Izvedba recepta je celozaslonska: brez glave in spodnje vrstice.
export default async function IzvedbaOgrodje({ children }: LayoutProps<"/izvedba">) {
  await zahtevajPrijavo("/moje-naloge");
  return <div className="flex min-h-dvh flex-col bg-white">{children}</div>;
}
