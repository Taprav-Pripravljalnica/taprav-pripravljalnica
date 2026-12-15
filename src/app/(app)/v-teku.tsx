import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import type { Uporabnik } from "@/lib/podatki";
import { stanjeIzDnevnika, vDogodek } from "@/lib/izvedba";
import { opozorilaCakanja } from "@/lib/izvedbe-streznik";
import { Cakajoce } from "./cakajoce";

// Okvir »V teku« na vrhu plana: moji odprti recepti in recepti na čakanju (z odštevanjem).
// Brez odprtih izvedb ga ni.
export async function VTeku({ u }: { u: Uporabnik }) {
  const B = await besedila();
  const p = await podatki();
  const izvedbe = (await p.odprteIzvedbeUporabnika(u.id)).filter((i) => i.status !== "na_cakanju");
  const { cakajoce, casStreznika } = await opozorilaCakanja(u);
  if (izvedbe.length === 0 && cakajoce.length === 0) return null;

  const naPremoru = new Set<string>();
  for (const i of izvedbe) {
    if (stanjeIzDnevnika(i.zacetek, (await p.dogodkiIzvedbe(i.id)).map(vDogodek)).vPavzi) naPremoru.add(i.id);
  }
  const recepti = new Map((await p.seznamReceptov()).map((r) => [r.id, r.ime]));
  const ura = new Intl.DateTimeFormat("sl-SI", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric", timeZone: "Europe/Ljubljana" });

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-xl font-bold">{B.plan.vTeku}</h2>
      {cakajoce.length > 0 && <Cakajoce cakajoce={cakajoce} casStreznika={casStreznika} />}
      <ul className="flex flex-col gap-3">
        {izvedbe.map((i) => (
          <li key={i.id}>
            <Link
              href={`/izvedba/${i.id}`}
              className="flex min-h-14 items-center gap-4 rounded-xl border-2 border-green-800 bg-green-50 p-4 active:bg-green-100"
            >
              <span className="flex flex-1 flex-col">
                <span className="text-xl font-bold">{recepti.get(i.receptId) ?? "Recept"}</span>
                <span className="text-gray-700">
                  {ura.format(i.zacetek)} · {naPremoru.has(i.id) ? B.izvedba.vPavzi : (B.izvedba.status[i.status as keyof typeof B.izvedba.status] ?? i.status)}
                </span>
              </span>
              <span className="text-lg font-bold text-green-900">{B.izvedba.nadaljujIzvedbo}</span>
              <ChevronRight size={28} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
