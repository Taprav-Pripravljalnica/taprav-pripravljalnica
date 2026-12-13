import { expect, it } from "vitest";
import { stanjeIzDnevnika } from "./izvedba";

it("»razveljavi« velja tudi po koncu izvedbe", () => {
  const s = stanjeIzDnevnika(0, [
    { id: "a", zapSt: 1, cas: 1, vrsta: "koncaj", izplenKosi: null, izplenG: 1, komentar: "" },
    { id: "b", zapSt: 2, cas: 2, vrsta: "razveljavi" },
  ]);
  expect(s.status).toBe("preklicano");
});
