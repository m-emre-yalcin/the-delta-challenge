import type { NextConfig } from "next";

// Proxy /api to Express so the browser needs no CORS.
const nextConfig: NextConfig = {
  rewrites: async () => [{ source: "/api/:path*", destination: `${process.env.API_URL ?? "http://localhost:4000"}/api/:path*` }],
};

export default nextConfig;
