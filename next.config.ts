import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=()",
  },
  ...(isProduction
    ? [
        {
          key: "Content-Security-Policy",
          value: [
            "default-src 'self'",
            // Next.js injects inline bootstrap scripts; they are same-origin.
            "script-src 'self' 'unsafe-inline'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob: https:",
            "font-src 'self' data:",
            "connect-src 'self'",
            "media-src 'self' data: blob:",
            "worker-src 'self' blob:",
            "object-src 'none'",
            "base-uri 'self'",
            "form-action 'self'",
            "frame-ancestors 'none'",
          ].join("; "),
        },
      ]
    : []),
];

const nextConfig: NextConfig = {
  devIndicators: false,
  // `pg` doit être EMBARQUÉ dans le bundle serveur : les packages listés ici
  // sont émis comme modules externes sous un nom haché (pg-<hash>), et le
  // packager de Wasmer Edge ne livre pas node_modules — le pilote était alors
  // introuvable au premier accès base (« Cannot find package
  // 'pg-587764f78a6c7a9c' »). PGlite reste externe : il n'est utilisé qu'en
  // local et charge ses fichiers .wasm depuis node_modules.
  serverExternalPackages: ["@electric-sql/pglite"],
  // La base locale PGlite et l'ancienne base SQLite ne doivent jamais être
  // embarquées dans un déploiement.
  outputFileTracingExcludes: {
    "/*": ["./data/**/*"],
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
};

export default nextConfig;
