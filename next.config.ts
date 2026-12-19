import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  serverExternalPackages: ["playwright-core", "@sparticuz/chromium"],
  outputFileTracingIncludes: {
    "/api/export-pdf": [
      "./public/fonts/**/*",
      "./public/img/**/*",
      "./node_modules/katex/dist/**/*",
      "./node_modules/@sparticuz/chromium/bin/**/*",
    ],
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
