"use client";

import { B } from "@/lib/besedila";
import { OdpisObrazec } from "@/components/odpis-obrazec";
import { odpisMedReceptom } from "../akcije";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog } from "./deli";

/** Hiter vnos odpisa med receptom (poveže se z izvedbo). */
export function OdpisDialog({ s, zapri }: { s: Skupno; zapri: () => void }) {
  return (
    <Dialog naslov={B.odpis.naslov} zapri={zapri}>
      <OdpisObrazec
        moznosti={[s.recept.ime, ...s.recept.sestavine.map((x) => x.ime)]}
        privzeto={s.recept.ime}
        shrani={(v) => odpisMedReceptom(s.izvedba.id, v)}
        poShranjevanju={(o) => {
          s.dodanOdpis(o);
          zapri();
        }}
      />
    </Dialog>
  );
}
