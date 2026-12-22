import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "standalone",
  serverExternalPackages: ["pg"],
  poweredByHeader: false,
  // Para subir archivos CSV de movimientos desde el formulario.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
};

export default nextConfig;
