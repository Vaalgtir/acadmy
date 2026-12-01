import { createReadStream } from "node:fs";
import type { FastifyInstance, FastifyReply } from "fastify";
import { badRequest } from "../errors";
import { addAttachment, findAttachment, getSubmission, listSubmissions, removeAttachment, saveDraft, submit } from "../services/submissions";

type Params = { enrollmentId: string; assignmentId: string };
const base = "/enrollments/:enrollmentId/assignments/:assignmentId/submission";

/** Envoie une pièce jointe en téléchargement, sans laisser le navigateur l'interpréter. */
export function sendAttachment(reply: FastifyReply, att: { name: string; mime: string; size: number; path: string }) {
  return reply
    .header("content-type", att.mime === "image/svg+xml" ? "application/octet-stream" : att.mime)
    .header("content-length", att.size)
    .header("content-disposition", `attachment; filename*=UTF-8''${encodeURIComponent(att.name)}`)
    .header("x-content-type-options", "nosniff")
    .send(createReadStream(att.path));
}

export async function submissionRoutes(app: FastifyInstance) {
  app.get("/submissions", async (req) => listSubmissions(req.userId));

  app.get(base, async (req) => {
    const { enrollmentId, assignmentId } = req.params as Params;
    return getSubmission(req.userId, enrollmentId, assignmentId);
  });

  app.put(base, async (req) => {
    const { enrollmentId, assignmentId } = req.params as Params;
    return saveDraft(req.userId, enrollmentId, assignmentId, req.body);
  });

  app.post(`${base}/submit`, async (req) => {
    const { enrollmentId, assignmentId } = req.params as Params;
    return submit(req.userId, enrollmentId, assignmentId);
  });

  app.post(`${base}/attachments`, async (req) => {
    const { enrollmentId, assignmentId } = req.params as Params;
    const file = await req.file();
    if (!file) throw badRequest("Aucun fichier reçu.");
    return addAttachment(req.userId, enrollmentId, assignmentId, file);
  });

  app.delete("/attachments/:id", async (req) => removeAttachment(req.userId, (req.params as { id: string }).id));

  app.get("/attachments/:id", async (req, reply) => sendAttachment(reply, await findAttachment(req.userId, (req.params as { id: string }).id)));
}
