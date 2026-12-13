import { SL as B } from "@/lib/besedila";
import { vCsv } from "@/lib/csv";
import { obmocjeMeseca, taMesec, veljavenMesec } from "@/lib/datum";
import { podatki } from "@/lib/podatki";
import { trenutniUporabnik } from "@/lib/seja";

/** Izvoz odpisov izbranega meseca v CSV (samo admin). */
export async function GET(req: Request) {
  const u = await trenutniUporabnik();
  if (!u || u.vloga !== "admin") return new Response("Samo za admine.", { status: 403 });

  const m = new URL(req.url).searchParams.get("mesec");
  const mesec = veljavenMesec(m) ? m : taMesec();
  const { od, do_ } = obmocjeMeseca(mesec);
  const odpisi = (await (await podatki()).odpisiObdobja(od, do_, null)).reverse();

  const datum = new Intl.DateTimeFormat("sl-SI", { timeZone: "Europe/Ljubljana", day: "2-digit", month: "2-digit", year: "numeric" });
  const ura = new Intl.DateTimeFormat("sl-SI", { timeZone: "Europe/Ljubljana", hour: "2-digit", minute: "2-digit" });
  const csv = vCsv(
    B.odpis.csvGlava,
    odpisi.map((o) => [
      datum.format(new Date(o.datum)),
      ura.format(new Date(o.datum)),
      o.uporabnikIme,
      o.izdelekAliSurovina,
      o.kolicina,
      o.enota,
      B.odpis.razlogi[o.razlog],
      o.opomba,
      o.receptIme,
      o.vrsta === "drugo" ? B.odpis.neStejeVZalogo : "",
    ]),
  );

  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="odpisi-${mesec}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
