import { describe, expect, it } from "vitest";
import { razvrstiNaloge, type NalogaZLastnikom } from "./urnik";

const n = (id: string, v: Partial<NalogaZLastnikom>) => ({ id, status: "odprto", prevzelId: null, ...v }) as NalogaZLastnikom;

describe("plan za zaposlenega", () => {
  it("razvrsti na moje, proste, tuje in končane", () => {
    const r = razvrstiNaloge(
      [
        n("prosta", {}),
        n("moja", { status: "v_delu", prevzelId: "ana" }),
        n("zaMojoVlogo", { kandidati: ["ana", "marko"] }),
        n("zaDrugoVlogo", { kandidati: ["marko"] }),
        n("tuja", { status: "prevzeto", prevzelId: "marko" }),
        n("koncana", { status: "koncano", prevzelId: "ana" }),
      ],
      "ana",
    );
    const id = (x: NalogaZLastnikom[]) => x.map((y) => y.id);
    expect(id(r.moje)).toEqual(["moja", "zaMojoVlogo"]);
    expect(id(r.prosto)).toEqual(["prosta", "zaDrugoVlogo"]);
    expect(id(r.drugi)).toEqual(["tuja"]);
    expect(id(r.koncano)).toEqual(["koncana"]);
  });
});
