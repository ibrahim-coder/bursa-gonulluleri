import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Yerelde kullanılan gömülü PostgreSQL; WASM dosyalarını kendisi yükler.
  serverExternalPackages: ["@electric-sql/pglite"],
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
