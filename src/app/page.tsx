import { Suspense } from "react";
import { connection } from "next/server";
import { podatki } from "@/lib/podatki";

async function StanjePodatkov() {
  await connection();
  const p = await podatki();
  const [uporabniki, recepti] = await Promise.all([p.seznamUporabnikov(), p.seznamReceptov()]);
  return (
    <p className="text-xl">
      Lokalna baza: {uporabniki.length} uporabnikov, {recepti.length} recept(ov)
      {recepti[0] ? ` – ${recepti[0].ime}` : ""}.
    </p>
  );
}

export default function Domov() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-6 text-center">
      <h1 className="text-4xl font-bold text-green-900">Taprav Pripravljalnica</h1>
      <p className="text-xl">Ogrodje aplikacije deluje. Naslednji korak: prijava s PIN-om.</p>
      <Suspense fallback={<p className="text-xl">Nalagam podatke …</p>}>
        <StanjePodatkov />
      </Suspense>
    </main>
  );
}
