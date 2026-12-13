"use client";

import { useB } from "@/components/jezik";
import { OdpisObrazec } from "@/components/odpis-obrazec";
import { odpisMedReceptom } from "../akcije";
import type { Skupno } from "./izvedba-zaslon";
import { Dialog } from "./deli";

/** Hiter vnos odpisa med receptom (poveže se z izvedbo). */
export function OdpisDialog({ s, zapri }: { s: Skupno; zapri: () => void }) {
  const B = useB();
  return (
    <Dialog naslov={B.odpis.naslov} zapri={zapri}>
      <OdpisObrazec
        moznosti={s.moznostiOdpisa}
        vReceptu={[
          s.izvedba.receptId,
          ...s.recept.sestavine.flatMap((x) => x.surovinaId ?? []),
          ...s.recept.embalaza.flatMap((e) => (e.material ?? []).map((m) => m.surovinaId)),
        ]}
        preklici={zapri}
        shrani={(v) => odpisMedReceptom(s.izvedba.id, v)}
        poShranjevanju={(o) => {
          s.dodanOdpis(o);
          zapri();
        }}
      />
    </Dialog>
  );
}
