import Link from "next/link";
import { Download } from "lucide-react";
import { besedila } from "@/lib/jezik";
import { formatCas } from "@/lib/izvedba";
import { podatki } from "@/lib/podatki";
import { fmt } from "@/lib/preracun";
import { preberiFilter, rezultati } from "@/lib/rezultati-streznik";
import { zahtevajPravico } from "@/lib/seja";
import { imaPravico } from "@/lib/pravice";
import { PreracunajStrosek } from "./preracunaj";

// Rezultati: uporabnik vidi svoje izvedbe, admin vse s filtri, povprečji in izvozom CSV.
// Na računalniku široka tabela, na telefonu kartice.
export default async function Rezultati({ searchParams }: PageProps<"/rezultati">) {
  const B = await besedila();
  const u = await zahtevajPravico("vidi_cene", "/rezultati");
  const admin = u.vloga === "admin";
  const f = preberiFilter(await searchParams);
  const { vrstice, povprecja, stroski, casNeSteje } = await rezultati(u, f);
  const smeCene = imaPravico(u, "vidi_cene");
  const evro = (n: number) =>
    new Intl.NumberFormat(B.locale, { style: "currency", currency: "EUR", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
  /** Strošek izvedbe: planiran in dejanski (skupaj in na kg); opozorilo, če je nepopoln. */
  const celicaStroska = (id: string) => {
    const s = stroski[id];
    if (!s) return <span className="text-gray-500">–</span>;
    const manjka = [...s.dejanski.manjka, ...s.dejanski.neovrednotenOdpis];
    return (
      <span className="flex flex-col items-end">
        <span className="text-gray-600">{evro(s.planiran.skupaj)}</span>
        <b>{evro(s.dejanski.skupaj)}</b>
        {s.dejanski.naKg !== null && <span className="text-sm text-gray-600">{evro(s.dejanski.naKg)} / kg</span>}
        {s.dejanski.nepopoln && (
          <span className="rounded bg-amber-100 px-1 text-sm font-semibold text-amber-900" title={`${B.rezultati.strosekNepopolnOpis}: ${manjka.join(", ")}`}>
            {B.rezultati.strosekNepopoln}
          </span>
        )}
      </span>
    );
  };
  const gumbPreracun = (id: string) =>
    admin && (!stroski[id] || stroski[id].dejanski.nepopoln) ? <PreracunajStrosek izvedbaId={id} /> : null;
  const p = await podatki();
  const osebe = admin ? await p.seznamUporabnikov() : [];
  const recepti = await p.seznamReceptov();

  const datum = new Intl.DateTimeFormat("sl-SI", {
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Ljubljana",
  });
  const min = (ms: number) => formatCas(ms);
  const odstopanje = (pct: number | null) =>
    pct === null ? (
      "–"
    ) : (
      <span className={pct > 10 ? "font-bold text-red-700" : pct < -10 ? "font-bold text-green-800" : ""}>
        {pct > 0 ? "+" : ""}
        {fmt(pct, 1)} %
      </span>
    );
  const polje = "h-10 rounded-xl border border-gray-300 px-3 text-lg";
  const iskalni = new URLSearchParams({
    od: f.od,
    do: f.do,
    ...(f.oseba ? { oseba: f.oseba } : {}),
    ...(f.recept ? { recept: f.recept } : {}),
  }).toString();

  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-2xl font-semibold">
        <span className="sr-only">{B.zavihki.rezultati} · </span>
        {admin ? B.rezultati.vse : B.rezultati.moji}
      </h1>

      {/* zavihek Admin vidi samo admin, zato pot do cenikov in prometa tu */}
      {smeCene && !admin && (
        <div className="flex flex-wrap gap-2">
          {([["/admin/ceniki", B.admin.ceniki], ["/admin/promet", B.admin.promet]] as const).map(([pot, ime]) => (
            <Link key={pot} href={pot} className="flex min-h-10 items-center rounded-xl bg-gray-200 px-4 text-lg font-bold active:bg-gray-300">
              {ime}
            </Link>
          ))}
        </div>
      )}

      <form className="grid gap-3 rounded-xl bg-gray-100 p-4 sm:grid-cols-2 lg:grid-cols-5 lg:items-end" method="get">
        <label className="flex flex-col gap-1">
          <span className="font-semibold">{B.rezultati.od}</span>
          <input type="date" name="od" defaultValue={f.od} className={polje} />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-semibold">{B.rezultati.do}</span>
          <input type="date" name="do" defaultValue={f.do} className={polje} />
        </label>
        {admin && (
          <label className="flex flex-col gap-1">
            <span className="font-semibold">{B.rezultati.oseba}</span>
            <select name="oseba" defaultValue={f.oseba ?? ""} className={polje}>
              <option value="">{B.rezultati.vsi}</option>
              {osebe.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.ime}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex flex-col gap-1">
          <span className="font-semibold">{B.rezultati.recept}</span>
          <select name="recept" defaultValue={f.recept ?? ""} className={polje}>
            <option value="">{B.rezultati.vsiRecepti}</option>
            {recepti.map((r) => (
              <option key={r.id} value={r.id}>
                {r.ime}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="min-h-10 rounded-xl bg-green-800 px-4 text-lg font-bold text-white">
          {B.rezultati.prikazi}
        </button>
      </form>

      {admin && vrstice.length > 0 && (
        <a
          href={`/rezultati/csv?${iskalni}`}
          className="flex min-h-10 items-center gap-2 self-start rounded-xl bg-gray-200 px-4 text-lg font-bold active:bg-gray-300"
        >
          <Download size={24} /> {B.rezultati.izvoz}
        </a>
      )}

      {vrstice.length === 0 && <p className="text-xl text-gray-600">{B.rezultati.ni}</p>}

      {casNeSteje.length > 0 && (
        <details className="rounded-xl border border-gray-300 px-4">
          <summary className="flex min-h-10 cursor-pointer items-center text-lg font-semibold">
            {B.rezultati.casNeSteje} ({casNeSteje.length})
          </summary>
          <ul className="flex flex-col gap-1 pb-3">
            {casNeSteje.map((x) => (
              <li key={x.id}>
                {datum.format(x.konec)} · {x.oseba} · {x.recept} · <span className="font-mono">{min(x.tekelMs)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}

      {povprecja.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-bold">{B.rezultati.povprecja}</h2>
          <div className="overflow-x-auto rounded-xl border border-gray-300">
            <table className="w-full min-w-[560px] text-lg">
              <thead className="bg-gray-100 text-left">
                <tr>
                  <th className="p-2">{B.rezultati.recept}</th>
                  <th className="p-2">{B.rezultati.oseba}</th>
                  <th className="p-2 text-right">{B.rezultati.stevilo}</th>
                  <th className="p-2 text-right">{B.rezultati.povprecniCas}</th>
                  <th className="p-2 text-right">{B.rezultati.standard}</th>
                  <th className="p-2 text-right">{B.rezultati.povprecniIzplen}</th>
                  <th className="p-2 text-right">{B.rezultati.odpisSkupaj}</th>
                </tr>
              </thead>
              <tbody>
                {povprecja
                  .filter((x) => admin || x.oseba !== B.rezultati.vsi)
                  .map((x) => (
                    <tr key={`${x.receptId}|${x.oseba}`} className={`border-t border-gray-200 ${x.oseba === B.rezultati.vsi ? "font-bold" : ""}`}>
                      <td className="p-2">{x.recept}</td>
                      <td className="p-2">{x.oseba}</td>
                      <td className="p-2 text-right tabular-nums">{x.stevilo}</td>
                      <td className="p-2 text-right font-mono tabular-nums">{min(x.casMs)}</td>
                      <td className="p-2 text-right font-mono tabular-nums">
                        {x.stdMs ? min(x.stdMs) : "–"}
                        {x.stdMs && x.stdStevilo < x.stevilo ? ` (${x.stdStevilo}/${x.stevilo})` : ""}
                      </td>
                      <td className="p-2 text-right tabular-nums">{x.izplenPct !== null ? `${fmt(x.izplenPct, 1)} %` : "–"}</td>
                      <td className="p-2 text-right tabular-nums">{x.odpisG ? `${fmt(x.odpisG)} g` : "–"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {vrstice.length > 0 && (
        <div className="flex flex-col gap-2">
          <h2 className="text-2xl font-bold">{admin ? B.rezultati.vse : B.rezultati.moji}</h2>

          {/* Računalnik: široka tabela */}
          <div className="hidden overflow-x-auto rounded-xl border border-gray-300 lg:block">
            <table className="w-full text-base">
              <thead className="bg-gray-100 text-left">
                <tr>
                  <th className="p-2">{B.rezultati.datum}</th>
                  {admin && <th className="p-2">{B.rezultati.oseba}</th>}
                  <th className="p-2">{B.rezultati.recept}</th>
                  <th className="p-2 text-right">{B.rezultati.sarza}</th>
                  <th className="p-2 text-right">{B.rezultati.faze}</th>
                  <th className="p-2 text-right">{B.rezultati.cas}</th>
                  <th className="p-2 text-right">{B.rezultati.standard}</th>
                  <th className="p-2 text-right">{B.rezultati.odstopanje}</th>
                  <th className="p-2 text-right">{B.rezultati.izplen}</th>
                  <th className="p-2 text-right">{B.rezultati.odpis}</th>
                  {smeCene && (
                    <th className="p-2 text-right">
                      {B.rezultati.strosekPlan}
                      <span className="block font-bold">{B.rezultati.strosekDejanski}</span>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {vrstice.map((v) => (
                  <tr key={v.id} className="border-t border-gray-200 align-top">
                    <td className="p-2 whitespace-nowrap">{datum.format(v.konec)}</td>
                    {admin && <td className="p-2">{v.oseba}</td>}
                    <td className="p-2">
                      {v.recept}
                      {v.komentar && <span className="block text-sm italic text-gray-600">{v.komentar}</span>}
                    </td>
                    <td className="p-2 text-right tabular-nums whitespace-nowrap">
                      {fmt(v.faktor, 2)} × ({fmt(v.planiranoKg, 2)} kg)
                    </td>
                    <td className="p-2 text-right font-mono tabular-nums whitespace-nowrap">
                      {min(v.casi.priprava)} / {min(v.casi.delo)} / {min(v.casi.pospravljanje)}
                    </td>
                    <td className="p-2 text-right font-mono font-bold tabular-nums">
                      {min(v.casi.skupaj)}
                      {v.predolg && <span className="block font-sans text-sm text-red-700">{B.rezultati.predolg}</span>}
                    </td>
                    <td className="p-2 text-right font-mono tabular-nums">
                      {v.stdMs ? `${v.ocena.length ? "≈ " : ""}${min(v.stdMs)}` : "–"}
                      {v.ocena.length > 0 && <span className="block font-sans text-sm text-amber-900">{B.standard.ocena(v.ocena)}</span>}
                    </td>
                    <td className="p-2 text-right tabular-nums">{odstopanje(v.odstopanjePct)}</td>
                    <td className="p-2 text-right tabular-nums whitespace-nowrap">
                      {v.izplenPct !== null ? `${fmt(v.izplenPct, 1)} %` : "–"}
                    </td>
                    <td className="p-2 text-right tabular-nums whitespace-nowrap">
                      {[v.odpisG ? `${fmt(v.odpisG)} g` : "", v.odpisKos ? `${fmt(v.odpisKos)} kos` : ""].filter(Boolean).join(" + ") || "–"}
                    </td>
                    {smeCene && (
                      <td className="p-2 text-right tabular-nums">
                        {celicaStroska(v.id)}
                        {gumbPreracun(v.id)}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Telefon/tablica: kartice */}
          <ul className="flex flex-col gap-3 lg:hidden">
            {vrstice.map((v) => (
              <li key={v.id} className="flex flex-col gap-1 rounded-xl border border-gray-300 p-4">
                <div className="flex justify-between gap-2">
                  <b className="text-xl">{v.recept}</b>
                  <span className="text-gray-600">{datum.format(v.konec)}</span>
                </div>
                {admin && <span className="text-lg">{v.oseba}</span>}
                <span className="text-lg">
                  {B.rezultati.cas}: <b className="font-mono">{min(v.casi.skupaj)}</b>
                  {v.predolg && <span className="text-base font-semibold text-red-700"> ({B.rezultati.predolg})</span>}
                  {v.stdMs ? ` / ${v.ocena.length ? "≈ " : ""}${min(v.stdMs)} · ` : " "}
                  {v.ocena.length ? <span className="text-base text-amber-900">{B.standard.ocena(v.ocena)}</span> : odstopanje(v.odstopanjePct)}
                </span>
                <span className="text-gray-700">
                  {B.rezultati.izplen}: {v.izplenPct !== null ? `${fmt(v.izplenPct, 1)} %` : "–"} · {B.rezultati.odpis}:{" "}
                  {v.odpisG ? `${fmt(v.odpisG)} g` : "–"} · {fmt(v.faktor, 2)} × {B.rezultati.sarza.toLowerCase()}
                </span>
                {smeCene && (
                  <span className="flex flex-wrap items-center gap-x-3 text-lg">
                    <span>{B.rezultati.strosekPlan}: {stroski[v.id] ? evro(stroski[v.id].planiran.skupaj) : "–"}</span>
                    <span>
                      {B.rezultati.strosekDejanski}: <b>{stroski[v.id] ? evro(stroski[v.id].dejanski.skupaj) : "–"}</b>
                      {stroski[v.id]?.dejanski.naKg != null && ` (${evro(stroski[v.id].dejanski.naKg!)} / kg)`}
                    </span>
                    {stroski[v.id]?.dejanski.nepopoln && (
                      <span className="rounded bg-amber-100 px-1 text-base font-semibold text-amber-900">{B.rezultati.strosekNepopoln}</span>
                    )}
                    {gumbPreracun(v.id)}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
