import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const config: NextConfig = {
  serverExternalPackages: ["yahoo-finance2"],
  turbopack: { root: dirname(fileURLToPath(import.meta.url)) },
  devIndicators: false,
  poweredByHeader: false,
};

export default config;
