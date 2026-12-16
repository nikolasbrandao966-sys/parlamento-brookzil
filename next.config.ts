import type { NextConfig } from "next";

function readList(name: string): string[] {
  return (process.env[name] ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
}

// Origens extras de preview (separadas por vírgula). Em produção/localhost não são necessárias.
const allowedDevOrigins = readList("ALLOWED_DEV_ORIGINS");
const allowedActionOrigins = readList("ALLOWED_ACTION_ORIGINS");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
  experimental: {
    ...(allowedActionOrigins.length > 0
      ? { serverActions: { allowedOrigins: allowedActionOrigins } }
      : {}),
  },
};

export default nextConfig;
