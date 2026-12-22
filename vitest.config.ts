import { configDefaults, defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    // Postgres testi (PGlite) vsakič zaženejo svojo bazo – to traja nekaj sekund.
    testTimeout: 60_000,
    hookTimeout: 60_000,
    // .claude/worktrees so stare kopije projekta, njihovi testi ne štejejo.
    exclude: [...configDefaults.exclude, ".claude/**"],
  },
});
