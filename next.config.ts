import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["googleapis", "bcryptjs"],
};

export default nextConfig;
