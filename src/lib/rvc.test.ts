import { describe, expect, it } from "vitest";
import { enotaRvc, najdiSurovino, pripraviRvc } from "./rvc";
import type { Surovina } from "./podatki/tipi";

describe("uvoz RVC", () => {
  it("normativi: enote se poenotijo, dvojniki se seštejejo", () => {
    const r = pripraviRvc(
      "vir;izdelek;sestavina;kolicina;enota\r\nBurgerji;Park burger;Sir Cheddar;1;kom\r\nBurgerji;Park burger;Kis;50;g\r\nBurgerji;Park burger;Kis;0,05;lit\r\nBurgerji;Park burger;Sol;x;kg\r\n",
    );
    expect(r.vrsta).toBe("normativ");
    expect(r.napake).toHaveLength(1);
    expect(r.predlogi.map((p) => [p.sestavina, p.vrednost, p.enota])).toEqual([["Sir Cheddar", 1, "kos"], ["Kis", 0.1, "kg"]]);
  });
  it("cene: cena na kg ali kos, ponovljen artikel velja zadnji", () => {
    const r = pripraviRvc("artikel;mera;dobavitelj;cena\r\nAioli omaka;kg;Ivanetič;4,4\r\nAioli omaka;lit;Ivanetič;5\r\nAmaze burger;kom;Vigros;1,825\r\nSol;g;;0,002\r\n");
    expect(r.predlogi.map((p) => [p.ime, p.vrednost, p.enota])).toEqual([["Aioli omaka", 5, "kg"], ["Amaze burger", 1.825, "kos"], ["Sol", 2, "kg"]]);
  });
  it("zavrne neznano glavo; enote", () => {
    expect(pripraviRvc("a;b\r\n1;2").vrsta).toBeNull();
    expect(enotaRvc("Kom").enota).toBe("kos");
  });
  it("surovina: natančno ime, sicer predlog", () => {
    const s = (ime: string) => ({ id: ime, ime, enota: "g", aktivna: true }) as unknown as Surovina;
    expect(najdiSurovino("čebula", [s("Čebula"), s("Česen")])?.natancno).toBe(true);
    expect(najdiSurovino("Cebula rjava", [s("Čebula rjava očiščena")])?.natancno).toBe(false);
    expect(najdiSurovino("xyz", [s("Čebula")])).toBeNull();
  });
});
