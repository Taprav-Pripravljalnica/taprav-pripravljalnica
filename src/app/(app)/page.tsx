import { Eye } from "lucide-react";
import { B } from "@/lib/besedila";
import { trenutniUporabnik } from "@/lib/seja";

// Plan dela: viden vsem, tudi brez prijave (samo ogled).
// Prevzem nalog in ostali gumbi so na voljo samo prijavljenim.
export default async function PlanDela() {
  const u = await trenutniUporabnik();
  const danes = new Intl.DateTimeFormat("sl-SI", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Europe/Ljubljana",
  }).format(new Date());

  const razdelki = [B.plan.danesOdprto, B.plan.danesVDelu, B.plan.koncanoDanes, B.plan.taTeden];

  return (
    <section className="flex flex-col gap-5">
      {!u && (
        <p className="flex items-center gap-3 rounded-xl bg-amber-100 p-4 text-lg font-semibold text-amber-900">
          <Eye size={28} className="shrink-0" /> {B.ogled.pasica}
        </p>
      )}
      <div>
        <h1 className="text-3xl font-bold">{B.zavihki.plan}</h1>
        <p className="text-xl text-gray-600 first-letter:uppercase">{danes}</p>
      </div>
      {razdelki.map((naslov) => (
        <div key={naslov} className="rounded-xl border border-gray-300 p-4">
          <h2 className="text-2xl font-bold">{naslov}</h2>
          <p className="mt-2 text-lg text-gray-500">{B.plan.prazno}</p>
        </div>
      ))}
    </section>
  );
}
