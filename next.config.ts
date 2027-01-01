import type { NextConfig } from "next";

const isStaging = (process.env.APP_ENV ?? "").trim().toLowerCase() === "staging";

const nextConfig: NextConfig = {
  reactCompiler: true,
  cacheComponents:false,
  images: {
    unoptimized: process.env.NODE_ENV === 'development',
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: '**',
      },
    ],
  },
  // removing this will lead to preview issues within ideavo iframe.
  allowedDevOrigins: ['*', '**.app', '**.dev', '**.ai'],
  typescript: {
    ignoreBuildErrors: true,
  },
  serverExternalPackages: ["pdfkit"],
  async redirects() {
    return [
      { source: "/services", destination: "/pricing", permanent: true },
      { source: "/services/:slug", destination: "/pricing", permanent: true },
      { source: "/order", destination: "/pricing", permanent: true },
      { source: "/order/:orderNumber", destination: "/dashboard", permanent: true },
      { source: "/request-quote", destination: "/pricing", permanent: true },
    ];
  },
  async headers() {
    if (!isStaging) return [];
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  turbopack: {
    rules:
      process.env.NODE_ENV === "development"
        ? {
            "*.{jsx,tsx}": {
              condition: { not: "foreign" },
              loaders: [require.resolve("@ideavo/webpack-tagger")],
            },
          }
        : {},
  },
} as NextConfig;

export default nextConfig;
