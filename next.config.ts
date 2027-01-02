import type { NextConfig } from "next";

// Static export for GitHub Pages; everything runs client-side.
const nextConfig: NextConfig = {
  output: "export",
  images: { unoptimized: true },
};

export default nextConfig;
