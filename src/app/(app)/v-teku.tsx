import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { podatki } from "@/lib/podatki";
import type { Uporabnik } from "@/lib/podatki";
import { casiPoFazah, stanjeIzDnevnika, vDogodek } from "@/lib/izvedba";
import { predolgCas, standardIzvedbe } from "@/lib/standard";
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
  // Verjetno pozabljen »Končaj«: predolg čas dela ali zaključek odprt že pol ure.
  const pozabljene = new Set<string>();
  const oprema = await p.seznamOpreme();
  for (const i of izvedbe) {
    const dogodki = (await p.dogodkiIzvedbe(i.id)).map(vDogodek);
    const stanje = stanjeIzDnevnika(i.zacetek, dogodki);
    if (stanje.vPavzi) naPremoru.add(i.id);
    const recept = await p.receptVerzija(i.receptId, i.receptVerzija);
    if (!recept) continue;
    const aktivno = casiPoFazah(stanje, casStreznika, recept.koraki).skupaj;
    const nazadnje = Math.max(i.zacetek, ...dogodki.map((d) => d.cas));
    if (
      predolgCas(aktivno, standardIzvedbe(recept, i.narocilo, oprema).skupaj) ||
      (stanje.status === "zakljucek" && casStreznika - nazadnje > 30 * 60_000)
    )
      pozabljene.add(i.id);
  }
  const recepti = new Map((await p.seznamReceptov()).map((r) => [r.id, r.ime]));
  const ura = new Intl.DateTimeFormat("sl-SI", { hour: "2-digit", minute: "2-digit", day: "numeric", month: "numeric", timeZone: "Europe/Ljubljana" });

  return (
    <section aria-label={B.plan.vTeku} className="flex flex-col gap-3">
      {cakajoce.length > 0 && <Cakajoce cakajoce={cakajoce} casStreznika={casStreznika} />}
      {izvedbe.map((i, j) => (
        <Link
          key={i.id}
          href={`/izvedba/${i.id}`}
          className={`flex flex-col gap-3 lg:flex-row lg:items-center lg:rounded-2xl lg:px-5 lg:py-2 ${
            pozabljene.has(i.id) ? "rounded-3xl bg-red-50 p-4 lg:bg-red-50" : "lg:bg-green-100"
          }`}
        >
          <span className="flex flex-1 flex-col lg:flex-row lg:flex-wrap lg:items-baseline lg:gap-x-4">
            <span className="text-base text-gray-600 lg:order-2">
              {B.plan.vTeku}: {naPremoru.has(i.id) ? B.izvedba.vPavzi.toLowerCase() : (B.izvedba.status[i.status as keyof typeof B.izvedba.status] ?? i.status)}, {ura.format(i.zacetek)}
            </span>
            <span className="text-xl font-bold lg:text-lg">{recepti.get(i.receptId) ?? "Recept"}</span>
            {pozabljene.has(i.id) && <span className="text-lg font-bold text-red-700 lg:order-3">{B.plan.seDelas}</span>}
          </span>
          {/* en poln gumb na zaslon: prvi odprti recept */}
          <span
            className={`flex min-h-16 items-center justify-center gap-2 rounded-xl px-5 text-xl font-bold lg:min-h-11 lg:border-2 lg:border-green-800 lg:bg-white lg:text-lg lg:text-green-900 ${
              j === 0 ? "bg-green-800 text-white" : "border-2 border-green-800 text-green-900"
            }`}
          >
            {B.izvedba.nadaljujIzvedbo} <ChevronRight size={26} aria-hidden />
          </span>
        </Link>
      ))}
    </section>
  );
}
