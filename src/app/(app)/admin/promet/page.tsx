import Link from "next/link";
import { Download } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { zahtevajPravico } from "@/lib/seja";
import { preberiFilterPrometa, pregledPrometa } from "@/lib/promet-streznik";
import { OBDOBJA, RAZVRSTITVE, type Vsota } from "@/lib/promet";

const polje = "h-10 rounded-xl border border-gray-300 px-3 text-lg";

export default async function Promet({ searchParams }: PageProps<"/admin/promet">) {
  const B = await besedila();
  const u = await zahtevajPravico("vidi_cene");
  const f = preberiFilterPrometa(await searchParams);
  const p = await pregledPrometa(u, f);
  const evro = (n: number) => new Intl.NumberFormat(B.locale, { style: "currency", currency: "EUR" }).format(n);
  const stevilo = (n: number, d = 0) => new Intl.NumberFormat(B.locale, { maximumFractionDigits: d }).format(n);
  const kratko = (d: string) => `${Number(d.slice(8, 10))}. ${Number(d.slice(5, 7))}.`;
  const imeObdobja = (k: string) =>
    f.obdobje === "teden" ? `${B.promet.tedenOd} ${kratko(k)}` : f.obdobje === "mesec" ? `${Number(k.slice(5, 7))}. ${k.slice(0, 4)}` : k;
  const q = new URLSearchParams({ od: f.od, do: f.do, obdobje: f.obdobje, razvrsti: f.razvrsti });
  const csv = (pogled: string) => `/admin/promet/csv?${q}&pogled=${pogled}`;

  const th = "p-2 text-right";
  const td = "p-2 text-right tabular-nums";
  const opozorilo = (v: Vsota) =>
    (v.brezCene !== 0 || v.brezStroska !== 0 || v.nepopolno !== 0) && (
      <span className="block text-sm font-semibold text-amber-900">
        {[
          v.brezCene !== 0 && `${stevilo(v.brezCene)} ${B.promet.brezCene}`,
          v.brezStroska !== 0 && `${stevilo(v.brezStroska)} ${B.promet.brezStroska}`,
          v.nepopolno !== 0 && `${stevilo(v.nepopolno)} ${B.promet.nepopolno}`,
        ]
          .filter(Boolean)
          .join(" · ")}
      </span>
    );
  const glavaTabele = (prvi: string, narejeno?: string) => (
    <thead className="bg-gray-100 text-left">
      <tr>
        <th className="p-2">{prvi}</th>
        {narejeno && <th className={th}>{narejeno}</th>}
        <th className={th}>{B.promet.izdano}</th>
        <th className={th}>{B.promet.prihodek}</th>
        <th className={th}>{B.promet.marza}</th>
      </tr>
    </thead>
  );
  const celice = (v: Vsota) => (
    <>
      <td className={td}>{stevilo(v.izdano)}</td>
      <td className={td}>
        {evro(v.prihodek)}
        {opozorilo(v)}
      </td>
      <td className={`${td} ${v.marza < 0 ? "text-red-800" : ""}`}>{evro(v.marza)}</td>
    </>
  );
  const naslov = (t: string, pogled: string) => (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-2xl font-bold">{t}</h2>
      <Link href={csv(pogled)} className="flex min-h-11 items-center gap-1 rounded-lg bg-gray-200 px-3 text-base font-semibold">
        <Download size={18} /> {B.promet.izvoz}
      </Link>
    </div>
  );

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-3xl font-bold">{B.admin.promet}</h1>
      <form className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-base font-semibold">
          {B.promet.od}
          <input type="date" name="od" defaultValue={f.od} className={`${polje} font-normal`} />
        </label>
        <label className="flex flex-col gap-1 text-base font-semibold">
          {B.promet.do}
          <input type="date" name="do" defaultValue={f.do} className={`${polje} font-normal`} />
        </label>
        <label className="flex flex-col gap-1 text-base font-semibold">
          {B.promet.obdobje}
          <select name="obdobje" defaultValue={f.obdobje} className={`${polje} font-normal`}>
            {OBDOBJA.map((o) => (
              <option key={o} value={o}>{B.promet.obdobja[o]}</option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1 text-base font-semibold">
          {B.promet.razvrsti}
          <select name="razvrsti" defaultValue={f.razvrsti} className={`${polje} font-normal`}>
            {RAZVRSTITVE.map((r) => (
              <option key={r} value={r}>{B.promet.razvrstitve[r]}</option>
            ))}
          </select>
        </label>
        <button type="submit" className="min-h-10 rounded-xl bg-green-800 px-4 text-lg font-bold text-white">{B.promet.prikazi}</button>
      </form>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          [B.promet.narejeno, `${stevilo(p.skupaj.narejenoKg, 1)} kg`],
          [B.promet.izdano, stevilo(p.skupaj.izdano)],
          [B.promet.prihodek, evro(p.skupaj.prihodek)],
          [B.promet.marza, evro(p.skupaj.marza)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl border border-gray-300 p-3">
            <div className="text-gray-700">{k}</div>
            <div className="text-2xl font-bold">{v}</div>
          </div>
        ))}
      </div>
      {opozorilo(p.skupaj)}
      <p className="text-gray-700">{B.promet.pojasnilo}</p>

      <div className="flex flex-col gap-2">
        {naslov(B.promet.poObdobju, "obdobje")}
        <div className="overflow-x-auto">
          <table className="w-full text-lg">
            {glavaTabele(B.promet.obdobje, `${B.promet.narejeno} (kg)`)}
            <tbody>
              {p.poObdobju.map((o) => (
                <tr key={o.obdobje} className="border-t border-gray-200">
                  <td className="p-2 font-semibold">{imeObdobja(o.obdobje)}</td>
                  <td className={td}>{stevilo(o.narejenoKg, 1)}</td>
                  {celice(o)}
                </tr>
              ))}
              {p.poObdobju.length === 0 && <tr><td colSpan={5} className="p-3 text-gray-600">{B.promet.brezPodatkov}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {naslov(B.promet.poIzdelku, "izdelek")}
        <div className="overflow-x-auto">
          <table className="w-full text-lg">
            {glavaTabele(B.promet.izdelek, `${B.promet.narejeno} (${B.promet.enot})`)}
            <tbody>
              {p.poIzdelku.map((o) => (
                <tr key={`${o.receptId}|${o.embalazaKljuc}`} className="border-t border-gray-200">
                  <td className="p-2 font-semibold">{p.imeIzdelka(o.receptId, o.embalazaKljuc)}</td>
                  <td className={td}>{stevilo(o.narejeno)}</td>
                  {celice(o)}
                </tr>
              ))}
              {p.poIzdelku.length === 0 && <tr><td colSpan={5} className="p-3 text-gray-600">{B.promet.brezPodatkov}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {naslov(B.promet.poKupcu, "kupec")}
        <div className="overflow-x-auto">
          <table className="w-full text-lg">
            {glavaTabele(B.promet.kupec)}
            <tbody>
              {p.poKupcu.map((o) => (
                <tr key={o.kupecId} className="border-t border-gray-200">
                  <td className="p-2 font-semibold">{p.imeKupca(o.kupecId)}</td>
                  {celice(o)}
                </tr>
              ))}
              {p.poKupcu.length === 0 && <tr><td colSpan={4} className="p-3 text-gray-600">{B.promet.brezPodatkov}</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {naslov(B.promet.izdaje, "izdaje")}
        <p className="text-gray-700">{B.promet.izdajePojasnilo}</p>
      </div>
    </section>
  );
}
