import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dovoli odpiranje razvojne verzije s telefona v istem Wi-Fi omrežju.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.16.*.*"],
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
