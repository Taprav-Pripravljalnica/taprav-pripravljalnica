import { danes, veljavenDatum } from "@/lib/datum";
import { podatki } from "@/lib/podatki";

// Plan je viden tudi brez prijave, zato podpis ne zahteva seje. Vrne samo kratek niz in ničesar ne zapiše.
export const dynamic = "force-dynamic";

export async function GET(zahteva: Request) {
  const od = new URL(zahteva.url).searchParams.get("od");
  const podpis = await (await podatki()).podpisPlana(veljavenDatum(od) ? od : danes());
  return new Response(podpis, { headers: { "content-type": "text/plain", "cache-control": "no-store" } });
}
