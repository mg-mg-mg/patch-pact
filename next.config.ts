import type { NextConfig } from "next";

const basePath = process.env.NEXT_BASE_PATH ?? "";

const config = {
  output: "export",
  basePath,
  ...(basePath ? { assetPrefix: basePath } : {}),
  images: { unoptimized: true },
  trailingSlash: true,
} satisfies NextConfig;

export default config;
