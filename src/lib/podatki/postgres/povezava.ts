import postgres from "postgres";
import type { SqlOdjemalec } from "./index";

type Parametri = postgres.ParameterOrJSON<never>[];

/**
 * Povezava na Supabase Postgres prek DATABASE_URL.
 * Na Vercelu uporabi »Transaction pooler« naslov (vrata 6543).
 */
export function postgresOdjemalec(url: string, { max = 5 } = {}): SqlOdjemalec {
  // max_pipeline: 1 – prek Supabase poolerja cevljene (pipelined) poizvedbe obvisijo brez odgovora.
  const sql = postgres(url, { prepare: false, max, idle_timeout: 20, max_pipeline: 1 });

  const vTransakciji = (tx: postgres.TransactionSql): SqlOdjemalec => ({
    q: async (besedilo, params = []) => (await tx.unsafe(besedilo, params as Parametri)) as never,
    transakcija: (fn) => fn(vTransakciji(tx)), // že v transakciji
  });

  return {
    q: async (besedilo, params = []) => (await sql.unsafe(besedilo, params as Parametri)) as never,
    transakcija: async (fn) => (await sql.begin((tx) => fn(vTransakciji(tx)))) as never,
  };
}
