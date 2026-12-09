import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("@/lib/podatki", () => ({ podatki: vi.fn() }));

const { ustvariZeton, preberiZeton, varnaPot, SEJA_TRAJANJE_S } = await import("./seja");

describe("seja", () => {
  it("prebere veljaven žeton", () => {
    expect(preberiZeton(ustvariZeton("abc"))).toBe("abc");
  });

  it("zavrne ponarejen ali potekel žeton", () => {
    const z = ustvariZeton("abc");
    const [vsebina] = z.split(".");
    const ponarejena = Buffer.from(JSON.stringify({ u: "admin", exp: Date.now() + 1e9 })).toString("base64url");
    expect(preberiZeton(`${ponarejena}.${z.split(".")[1]}`)).toBeNull();
    expect(preberiZeton(`${vsebina}.xxx`)).toBeNull();
    expect(preberiZeton("smeti")).toBeNull();
    expect(preberiZeton(undefined)).toBeNull();
    const zdaj = Date.now();
    expect(preberiZeton(ustvariZeton("abc", zdaj), zdaj + SEJA_TRAJANJE_S * 1000 + 1)).toBeNull();
  });

  it("dovoli samo povratne poti znotraj aplikacije", () => {
    expect(varnaPot("/recepti")).toBe("/recepti");
    expect(varnaPot("//zlobno.si")).toBe("/");
    expect(varnaPot("https://zlobno.si")).toBe("/");
    expect(varnaPot(undefined)).toBe("/");
  });
});
