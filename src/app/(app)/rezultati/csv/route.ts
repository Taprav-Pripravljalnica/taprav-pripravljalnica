import { SL as B } from "@/lib/besedila";
import { vCsv } from "@/lib/csv";
import { preberiFilter, rezultati } from "@/lib/rezultati-streznik";
import { trenutniUporabnik } from "@/lib/seja";

const minute = (ms: number) => Math.round(ms / 600) / 100; // 2 decimalki

/** Izvoz rezultatov v CSV (samo admin, z istimi filtri kot na zaslonu). */
export async function GET(req: Request) {
  const u = await trenutniUporabnik();
  if (!u || u.vloga !== "admin") return new Response("Samo za admine.", { status: 403 });
  const q = new URL(req.url).searchParams;
  const f = preberiFilter({ od: q.get("od"), do: q.get("do"), oseba: q.get("oseba"), recept: q.get("recept") });
  const { vrstice, stroski } = await rezultati(u, f);

  const datum = new Intl.DateTimeFormat("sl-SI", { timeZone: "Europe/Ljubljana", day: "2-digit", month: "2-digit", year: "numeric" });
  const ura = new Intl.DateTimeFormat("sl-SI", { timeZone: "Europe/Ljubljana", hour: "2-digit", minute: "2-digit" });
  const csv = vCsv(
    [...B.rezultati.csvGlava, ...B.rezultati.csvGlavaStrosek],
    [...vrstice].reverse().map((v) => [
      datum.format(v.konec),
      ura.format(v.konec),
      v.oseba,
      v.recept,
      Math.round(v.faktor * 100) / 100,
      Math.round(v.planiranoKg * 100) / 100,
      minute(v.casi.priprava),
      minute(v.casi.delo),
      minute(v.casi.pospravljanje),
      minute(v.casi.skupaj),
      v.stdMs ? minute(v.stdMs) : null,
      v.odstopanjePct,
      minute(v.casi.cakanje),
      v.izplenG !== null ? Math.round(v.izplenG / 10) / 100 : null,
      v.izplenPct,
      v.odpisG,
      v.odpisKos,
      v.komentar,
      v.ocena.length ? "da" : "ne",
      stroski[v.id]?.planiran.skupaj ?? null,
      stroski[v.id]?.dejanski.skupaj ?? null,
      stroski[v.id]?.dejanski.surovine ?? null,
      stroski[v.id]?.dejanski.embalaza ?? null,
      stroski[v.id]?.dejanski.delo ?? null,
      stroski[v.id]?.dejanski.odpis ?? null,
      stroski[v.id]?.dejanski.rezija ?? null,
      stroski[v.id]?.dejanski.naKg ?? null,
      stroski[v.id] ? (stroski[v.id].dejanski.nepopoln ? "da" : "ne") : null,
    ]),
  );
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="rezultati-${f.od}-${f.do}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
