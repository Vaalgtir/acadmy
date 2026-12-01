import { fileURLToPath } from "node:url";
import { defineConfig } from "prisma/config";

// Avec un prisma.config.ts, Prisma ne lit plus .env tout seul : même chargement que src/env.ts.
try {
  process.loadEnvFile(fileURLToPath(new URL("./.env", import.meta.url)));
} catch {
  // Pas de fichier .env : on s'appuie sur les variables déjà définies.
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
});
