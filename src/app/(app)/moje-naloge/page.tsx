import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { B } from "@/lib/besedila";
import { podatki } from "@/lib/podatki";
import { zahtevajPrijavo } from "@/lib/seja";

// MVP: izvedbe v teku (da se lahko vrneš v recept). Naloge iz plana in
// naloge na čakanju s timerji pridejo v korakih 4 in 8.
export default async function MojeNaloge() {
  const u = await zahtevajPrijavo("/moje-naloge");
  const p = await podatki();
  const izvedbe = await p.odprteIzvedbeUporabnika(u.id);
  const recepti = new Map((await p.seznamReceptov()).map((r) => [r.id, r.ime]));
  const ura = new Intl.DateTimeFormat("sl-SI", {
    hour: "2-digit",
    minute: "2-digit",
    day: "numeric",
    month: "numeric",
    timeZone: "Europe/Ljubljana",
  });

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.zavihki.mojeNaloge}</h1>
      <h2 className="text-2xl font-bold">{B.izvedba.odprteIzvedbe}</h2>
      {izvedbe.length === 0 && <p className="text-xl text-gray-600">{B.izvedba.niOdprtih}</p>}
      <ul className="flex flex-col gap-3">
        {izvedbe.map((i) => (
          <li key={i.id}>
            <Link
              href={`/izvedba/${i.id}`}
              className="flex min-h-[72px] items-center gap-4 rounded-xl border-2 border-green-800 bg-green-50 p-4 active:bg-green-100"
            >
              <span className="flex flex-1 flex-col">
                <span className="text-xl font-bold">{recepti.get(i.receptId) ?? "Recept"}</span>
                <span className="text-gray-700">
                  {ura.format(i.zacetek)} · {i.status}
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
