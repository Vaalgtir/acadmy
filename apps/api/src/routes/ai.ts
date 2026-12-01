import { readFileSync } from "node:fs";
import { courseJsonSchema } from "@acadmy/core";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { env } from "../env";
import { HttpError } from "../errors";
import { runTool } from "../services/ai-tools";
import { findAttachment } from "../services/submissions";
import { importCourse } from "../services/import";
import { authenticateToken, logAiActivity, type AiIdentity } from "../tokens";
import { sendAttachment } from "./submissions";

declare module "fastify" {
  interface FastifyRequest {
    ai: AiIdentity | null;
  }
}

export function bearer(req: FastifyRequest) {
  const header = req.headers.authorization ?? "";
  return header.startsWith("Bearer ") ? header.slice(7).trim() : null;
}

/** Mode d'emploi de l'enseignant IA, avec l'adresse de cette instance. */
export function guideText() {
  let text: string;
  try {
    text = readFileSync(env.GUIDE_PATH, "utf8");
  } catch {
    text = `# Acadmy — mode d'emploi de l'enseignant IA\n\nLe guide complet est sur ${env.GUIDE_URL}.`;
  }
  return text.replaceAll("https://acadmy.doug-apes.fr", env.PUBLIC_URL);
}

/** Routes publiques destinées aux IA : rien de personnel, pas d'authentification. */
export async function aiPublicRoutes(app: FastifyInstance) {
  app.get("/api/ai/guide", async (_req, reply) => reply.type("text/markdown; charset=utf-8").send(guideText()));
  app.get("/api/ai/course-format", async () => courseJsonSchema());
}

/** API REST de l'enseignant IA : authentification par jeton uniquement. */
export async function aiRoutes(app: FastifyInstance) {
  app.decorateRequest("ai", null);
  app.addHook("preHandler", async (req, reply) => {
    const raw = bearer(req);
    const who = raw ? await authenticateToken(raw) : null;
    if (!who) return reply.code(401).send({ error: "Jeton d'enseignant manquant ou invalide (en-tête Authorization: Bearer acd_…)." });
    req.ai = who;
  });

  const who = (req: FastifyRequest) => {
    if (!req.ai) throw new HttpError(401, "Non authentifié");
    return req.ai;
  };

  app.get("/me", async (req) => runTool(who(req), "profil", {}));
  app.get("/submissions", async (req) => runTool(who(req), "lister_rendus", req.query));
  app.get("/submissions/:id", async (req) => runTool(who(req), "lire_rendu", req.params));
  app.post("/submissions/:id/review", async (req) => runTool(who(req), "corriger_rendu", { ...(req.body as object), id: (req.params as { id: string }).id }));
  app.get("/attachments/:id", async (req, reply) => sendAttachment(reply, await findAttachment(who(req).userId, (req.params as { id: string }).id)));
  app.get("/attachments/:id/text", async (req) => runTool(who(req), "lire_piece_jointe", req.params));
  app.get("/courses", async (req) => runTool(who(req), "lister_cours", {}));
  app.get("/courses/:slug", async (req) => runTool(who(req), "lire_cours", req.params));
  app.put("/courses/:slug", async (req) => {
    const ai = who(req);
    const result = await importCourse(ai.userId, req.body, (req.params as { slug: string }).slug);
    await logAiActivity(ai.aiTeacherId, "import", `A ${result.cree ? "importé" : "mis à jour"} « ${result.titre} » (version ${result.version})`);
    return result;
  });
  app.patch("/courses/:slug", async (req) => {
    const { visibilite } = z.object({ visibilite: z.enum(["PUBLIC", "PRIVATE"]) }).parse(req.body);
    return runTool(who(req), "publier_cours", { slug: (req.params as { slug: string }).slug, visibilite });
  });
}
