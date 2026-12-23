import type { NextConfig } from "next";

const config: NextConfig = {
  agentRules: false, // keep `next dev` from writing AGENTS.md into the repository
  poweredByHeader: false,
  experimental: { agentUpgrade: false, serverActions: { bodySizeLimit: "4.4mb" }, proxyClientMaxBodySize: "4.4mb" },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
        ],
      },
    ];
  },
};

export default config;
