/** Brez šumnikov in velikih črk, da »cesen« najde »Česen«. */
export const enostavno = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("sl");

const besede = (t: string) => enostavno(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/** Število napak med iskanim in začetkom besede (manjkajoča, odvečna, napačna ali zamenjana črka). */
function napake(iskano: string, beseda: string): number {
  let prej: number[] = [];
  let vrsta = Array.from({ length: beseda.length + 1 }, (_, j) => j);
  for (let i = 1; i <= iskano.length; i++) {
    const nova = [i];
    for (let j = 1; j <= beseda.length; j++) {
      const enaka = iskano[i - 1] === beseda[j - 1] ? 0 : 1;
      let d = Math.min(vrsta[j] + 1, nova[j - 1] + 1, vrsta[j - 1] + enaka);
      if (i > 1 && j > 1 && iskano[i - 1] === beseda[j - 2] && iskano[i - 2] === beseda[j - 1]) d = Math.min(d, prej[j - 2] + 1);
      nova.push(d);
    }
    prej = vrsta;
    vrsta = nova;
  }
  return Math.min(...vrsta);
}

/** Kako slabo se iskana beseda ujema (0 = začetek besede), null = sploh ne. */
function ocena(iskana: string, v: string[]): number | null {
  if (v.some((b) => b.startsWith(iskana))) return 0;
  if (v.some((b) => b.includes(iskana))) return 1;
  // kratkim besedam napak ne opraščamo, sicer bi našle skoraj vse
  if (iskana.length < 4) return null;
  const n = Math.min(...v.map((b) => napake(iskana, b)));
  return n <= (iskana.length < 7 ? 1 : 2) ? 1 + n : null;
}

/** Zadetki, najboljši najprej; vrstni red iskanih besed ni pomemben. Prazno iskanje vrne vse. */
export function isci<T>(seznam: T[], iskanje: string, besedilo: (x: T) => string): T[] {
  const iskane = besede(iskanje);
  if (iskane.length === 0) return seznam;
  return seznam
    .flatMap((x) => {
      const v = besede(besedilo(x));
      const ocene = iskane.map((i) => ocena(i, v));
      return ocene.some((o) => o === null) ? [] : [{ x, vsota: ocene.reduce<number>((a, o) => a + o!, 0) }];
    })
    .sort((a, b) => a.vsota - b.vsota)
    .map((z) => z.x);
}
