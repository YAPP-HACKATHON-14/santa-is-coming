import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Use the same Tailwind compiler when running Next with --webpack.
  webpack(config) {
    config.module.rules.push({
      test: /[\\/]globals\.css$/,
      enforce: "pre",
      loader: "@tailwindcss/turbopack",
    });
    return config;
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
