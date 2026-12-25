import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: { NEXT_PUBLIC_VERSAO: process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.VERSAO_TESTE ?? "local" },
  // Endereço antigo leva ao oficial: o aplicativo instalado fica preso ao endereço de onde foi instalado.
  async redirects() {
    return [{ source: "/:caminho*", has: [{ type: "host", value: "associa-o-financeiro-256h.vercel.app" }], destination: "https://estanciadalagoa.vercel.app/:caminho*", permanent: false }];
  },
  async headers() {
    return [
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache, no-store, must-revalidate" }] },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
    ];
  },
};

export default nextConfig;
