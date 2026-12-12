import { SL as B } from "@/lib/besedila";
import { vCsv } from "@/lib/csv";
import { imaPravico } from "@/lib/pravice";
import { preberiFilterPrometa, pregledPrometa } from "@/lib/promet-streznik";
import { trenutniUporabnik } from "@/lib/seja";

const r2 = (n: number | null) => (n === null ? null : Math.round(n * 100) / 100);

/** Izvoz prometa v CSV (pravica »vidi_cene«): pogled = obdobje | izdelek | kupec | izdaje. */
export async function GET(req: Request) {
  const u = await trenutniUporabnik();
  if (!u || !imaPravico(u, "vidi_cene")) return new Response("Nimaš pravice videti cen.", { status: 403 });
  const q = new URL(req.url).searchParams;
  const f = preberiFilterPrometa({ od: q.get("od"), do: q.get("do"), obdobje: q.get("obdobje"), razvrsti: q.get("razvrsti") });
  const pogled = q.get("pogled") ?? "izdaje";
  const p = await pregledPrometa(u, f);
  const C = B.promet.csv;

  let glava: string[];
  let vrstice: (string | number | null)[][];
  if (pogled === "obdobje") {
    glava = [C.obdobje, C.narejenoKg, ...C.vsote];
    vrstice = p.poObdobju.map((o) => [o.obdobje, o.narejenoKg, o.izdano, o.prihodek, o.marza, o.brezCene, o.brezStroska, o.nepopolno]);
  } else if (pogled === "izdelek") {
    glava = [C.izdelek, C.narejeno, ...C.vsote];
    vrstice = p.poIzdelku.map((o) => [p.imeIzdelka(o.receptId, o.embalazaKljuc), o.narejeno, o.izdano, o.prihodek, o.marza, o.brezCene, o.brezStroska, o.nepopolno]);
  } else if (pogled === "kupec") {
    glava = [C.kupec, ...C.vsote];
    vrstice = p.poKupcu.map((o) => [p.imeKupca(o.kupecId), o.izdano, o.prihodek, o.marza, o.brezCene, o.brezStroska, o.nepopolno]);
  } else {
    glava = C.izdaje;
    vrstice = p.izdaje.map((i) => [i.datum, p.imeKupca(i.kupecId), p.imeIzdelka(i.receptId, i.embalazaKljuc), i.kolicina, i.cena, r2(i.prihodek), r2(i.strosek), r2(i.marza), i.enotBrezStroska, i.enotNepopolnih]);
  }
  return new Response(vCsv(glava, vrstice), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="promet-${pogled}-${f.od}-${f.do}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
