import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@fleetlock/sdk"],
  webpack: (config) => {
    config.resolve = config.resolve ?? {};
    config.resolve.fallback = {
      ...config.resolve.fallback,
      "sodium-native": false,
    };
    config.resolve.alias = {
      ...config.resolve.alias,
      "sodium-native": false,
    };
    return config;
  },
};

export default nextConfig;
