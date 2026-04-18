import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Uploads/downloads use streaming; excluded from proxy body limits
  // See proxy.ts matcher which excludes /api/files and /api/firmware
} as NextConfig;

export default nextConfig;
