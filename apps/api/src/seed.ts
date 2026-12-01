import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import type { FastifyBaseLogger } from "fastify";
import { auth } from "./auth";
import { prisma } from "./db";
import { env } from "./env";
import { importCourse } from "./services/import";

/**
 * Développement local : crée le compte de démonstration (DEMO_EMAIL) et (ré)importe pour lui
 * les cours du dossier IMPORT_COURSES_DIR. Rien ne se passe si ces variables sont absentes.
 */
export async function seed(log: FastifyBaseLogger) {
  if (!env.DEMO_EMAIL) return;
  let user = await prisma.user.findUnique({ where: { email: env.DEMO_EMAIL } });
  if (!user) {
    await auth.api.signUpEmail({ body: { email: env.DEMO_EMAIL, password: env.DEMO_PASSWORD, name: "Eric" } });
    user = await prisma.user.findUniqueOrThrow({ where: { email: env.DEMO_EMAIL } });
    log.info(`Compte de démonstration créé : ${env.DEMO_EMAIL}`);
  }
  if (!env.IMPORT_COURSES_DIR) return;
  const files = (await readdir(env.IMPORT_COURSES_DIR).catch(() => [])).filter((f) => /\.(ya?ml|json)$/.test(f));
  for (const file of files) {
    try {
      const result = await importCourse(user.id, await readFile(join(env.IMPORT_COURSES_DIR, file), "utf8"));
      log.info(`Cours importé : ${result.titre} (version ${result.version})`);
    } catch (e) {
      const err = e as Error & { details?: unknown };
      log.error({ details: err.details }, `Import de ${file} impossible : ${err.message}`);
    }
  }
}
