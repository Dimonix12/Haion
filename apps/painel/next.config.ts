import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";

const nextConfig: NextConfig = {
  transpilePackages: ["@haion/db", "@haion/agenda"],
  poweredByHeader: false,
};

export default nextConfig;

// Em `next dev`, deixa as variáveis do wrangler (.dev.vars) disponíveis.
initOpenNextCloudflareForDev();
