import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.68.107"],
  cacheComponents: true,
  partialPrefetching: true,
  async redirects() {
    return [
      { source: "/settings/users", destination: "/users", permanent: true },
      {
        source: "/farms/:farm/settings",
        destination: "/farms/:farm/settings/seasons",
        permanent: false,
      },
    ];
  },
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
