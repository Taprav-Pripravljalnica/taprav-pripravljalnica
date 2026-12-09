import { sl, zdruzi, type Besedila } from "./besedila";
import { en } from "./besedila-en";
import { hi } from "./besedila-hi";
import type { Jezik } from "./podatki/tipi";

const slovarji: Record<Jezik, Besedila> = {
  sl: sl as Besedila,
  en: zdruzi(sl as Besedila, en),
  hi: zdruzi(sl as Besedila, hi),
};

export function besedilaZa(jezik: Jezik): Besedila {
  return slovarji[jezik] ?? slovarji.sl;
}

export function veljavenJezik(x: unknown): x is Jezik {
  return x === "sl" || x === "en" || x === "hi";
}
