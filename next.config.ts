import type { NextConfig } from "next";
import { execSync } from "node:child_process";

// Build ID fixo por commit: quando se publica um artigo (o código não muda), o build ID
// é o mesmo do deploy anterior e as páginas que não mudaram saem iguais byte a byte.
// O envio por FTP (incremental) só sobe então o que mudou, em vez de ~1000 ficheiros.
function buildIdDoCommit(): string | null {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 12);
  try {
    return execSync("git rev-parse --short=12 HEAD").toString().trim();
  } catch {
    return null; // sem git: o Next gera um aleatório, como antes
  }
}

const nextConfig: NextConfig = {
  generateBuildId: async () => buildIdDoCommit(),
  output: "export",
  trailingSlash: true,
  basePath: "",
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "cdn.sanity.io",
      },
    ],
  },
};

export default nextConfig;
