import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

/**
 * En-têtes de sécurité du front. À reproduire à l'identique sur l'hébergement de production
 * (reverse proxy ou CDN) : voir « Sécurité » dans le README.
 */
const baseHeaders = {
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  "Cross-Origin-Opener-Policy": "same-origin",
};

/** CSP stricte : aucun script inline ni tiers, polices Google uniquement. */
export const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' https://fonts.googleapis.com",
  "font-src https://fonts.gstatic.com",
  "img-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    // Le serveur de développement injecte des scripts inline (rechargement à chaud) : pas de CSP ici.
    headers: baseHeaders,
    proxy: {
      // En conteneur (docker-compose.yml), l'API est joignable par son nom de service.
      "/api": { target: process.env.API_PROXY_TARGET ?? "http://127.0.0.1:3100" },
      "/mcp": { target: process.env.API_PROXY_TARGET ?? "http://127.0.0.1:3100" },
    },
  },
  preview: {
    port: 4173,
    headers: { ...baseHeaders, "Content-Security-Policy": contentSecurityPolicy },
    proxy: {
      "/api": { target: "http://127.0.0.1:3100" },
      "/mcp": { target: "http://127.0.0.1:3100" },
    },
  },
  build: {
    sourcemap: false,
  },
});
