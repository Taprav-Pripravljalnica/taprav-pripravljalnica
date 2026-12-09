import { LokalniPodatki } from "./index";
import { pogodbaPodatkov } from "../pogodba";
import { vnesiTestnePodatke } from "../zacetni-podatki";

pogodbaPodatkov("lokalno (SQLite)", async () => {
  const p = new LokalniPodatki(":memory:");
  await vnesiTestnePodatke(p);
  return p;
});
