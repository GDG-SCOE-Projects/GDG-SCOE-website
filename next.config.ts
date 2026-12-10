import type { NextConfig } from "next";
import { site } from "./src/content/site";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // PGlite (local development database) ships WebAssembly; load it from node_modules instead of bundling it.
  serverExternalPackages: ["@electric-sql/pglite"],
  async redirects() {
    return [
      { source: "/quiz", destination: site.quizUrl, permanent: false },
      { source: "/quiz/:path*", destination: site.quizUrl, permanent: false },
    ];
  },
};

export default nextConfig;
