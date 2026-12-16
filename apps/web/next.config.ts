import type { NextConfig } from "next";
import { hostname, networkInterfaces } from "node:os";

/**
 * Let other devices on the local network use the dev server through this machine's own
 * addresses (e.g. http://my-mac.local:3000 or http://192.168.0.10:3000). Dev only: Next.js
 * otherwise blocks dev assets for any host but localhost. Restart `npm run dev` if the IP changes.
 */
function lanHostnames(): string[] {
  const ips = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a && a.family === "IPv4" && !a.internal)
    .map((a) => a!.address);
  return [`${hostname().replace(/\.local$/i, "")}.local`, ...ips];
}

const nextConfig: NextConfig = {
  allowedDevOrigins: process.env.NODE_ENV === "production" ? [] : lanHostnames(),
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
