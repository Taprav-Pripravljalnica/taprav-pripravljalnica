import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dovoli odpiranje razvojne verzije s telefona v istem Wi-Fi omrežju.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.16.*.*"],
  // Lokalna baza (PGlite) se ne pakira in ne gre v datoteke za Vercel: v živo teče samo PODATKI=supabase.
  serverExternalPackages: ["@electric-sql/pglite"],
  outputFileTracingExcludes: { "/*": ["./node_modules/@electric-sql/**", "./.next/node_modules/@electric-sql/**"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
