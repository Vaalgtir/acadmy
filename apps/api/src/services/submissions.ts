import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rm, stat } from "node:fs/promises";
import { extname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import type { Readable } from "node:stream";
import { daysBetween, relativeDate, type AttachmentDTO, type ReviewDTO, type SubmissionDTO, type SubmissionListItemDTO, type Verdict } from "@acadmy/core";
import { z } from "zod";
import { prisma } from "../db";
import { env } from "../env";
import { badRequest, HttpError, notFound } from "../errors";
import { logAiActivity } from "../tokens";
import { assignmentRef, loadEnrollment } from "./views";

export const MAX_ATTACHMENT_BYTES = 20 * 1024 * 1024;
const MAX_ATTACHMENTS = 10;
/** Types acceptés : ce qu'un cours demande de rendre (fiches, notebooks, données, graphiques). */
export const ALLOWED_TYPES: Record<string, string> = {
  ".pdf": "application/pdf",
  ".ipynb": "application/x-ipynb+json",
  ".md": "text/markdown",
  ".txt": "text/plain",
  ".csv": "text/csv",
  ".py": "text/x-python",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
};

const draftSchema = z.object({
  contenu: z.string().max(100_000),
  liens: z.array(z.url({ protocol: /^https?$/ }).max(500)).max(10),
});

/** Vérifie que le devoir appartient bien au cours de l'inscription, et que l'inscription est à l'utilisateur. */
async function locate(userId: string, enrollmentId: string, assignmentId: string) {
  const enrollment = await prisma.enrollment.findUnique({ where: { id: enrollmentId } });
  if (!enrollment || enrollment.userId !== userId) throw notFound("Inscription");
  const assignment = await prisma.assignment.findUnique({ where: { id: assignmentId }, include: { module: { include: { course: true } } } });
  if (!assignment || assignment.module.courseId !== enrollment.courseId) throw notFound("Devoir");
  return { enrollment, assignment };
}

const attachmentDTO = (a: { id: string; name: string; mime: string; size: number }): AttachmentDTO => ({ id: a.id, nom: a.name, mime: a.mime, taille: a.size });

type ReviewRow = { id: string; score: number | null; verdict: Verdict; feedback: string; strengths: unknown; toImprove: unknown; furtherGoing: string | null; createdAt: Date; aiTeacher: { name: string } | null };

export const reviewDTO = (r: ReviewRow, version: number, bareme: number): ReviewDTO => ({
  id: r.id,
  version,
  note: r.score,
  bareme,
  verdict: r.verdict,
  retour: r.feedback,
  pointsForts: r.strengths as string[],
  aRetravailler: r.toImprove as string[],
  pourAllerPlusLoin: r.furtherGoing,
  enseignant: r.aiTeacher?.name ?? "Enseignant",
  creeLe: r.createdAt.toISOString(),
});

export async function getSubmission(userId: string, enrollmentId: string, assignmentId: string): Promise<SubmissionDTO> {
  const { enrollment, assignment } = await locate(userId, enrollmentId, assignmentId);
  const sub = await prisma.submission.findUnique({
    where: { enrollmentId_assignmentId: { enrollmentId, assignmentId } },
    include: { attachments: true, versions: { orderBy: { number: "desc" }, include: { review: { include: { aiTeacher: { select: { name: true } } } } } } },
  });
  const echeance = relativeDate(enrollment.startDate, assignment.dueWeek, assignment.dueDay);
  const byId = new Map((sub?.attachments ?? []).map((a) => [a.id, a]));
  return {
    id: sub?.id ?? null,
    enrollmentId,
    assignment: {
      id: assignment.id,
      cle: assignment.key,
      titre: assignment.title,
      type: assignment.type,
      consignes: assignment.instructions,
      criteres: assignment.criteria as string[],
      bareme: assignment.maxScore,
      echeance,
      joursRestants: daysBetween(env.today(), echeance),
      module: { code: assignment.module.code, titre: assignment.module.title, objectifs: assignment.module.objectives as string[] },
      cours: { slug: assignment.module.course.slug, titre: assignment.module.course.title },
    },
    statut: sub?.status ?? "BROUILLON",
    contenu: sub?.content ?? "",
    liens: (sub?.links as string[]) ?? [],
    pieces: (sub?.attachments ?? []).filter((a) => !a.detached).map(attachmentDTO),
    version: sub?.version ?? 0,
    modifieLe: sub?.updatedAt.toISOString() ?? null,
    versions: (sub?.versions ?? []).map((v) => ({
      version: v.number,
      contenu: v.content,
      liens: v.links as string[],
      pieces: (v.attachmentIds as string[]).map((id) => byId.get(id)).filter((a) => !!a).map(attachmentDTO),
      renduLe: v.submittedAt.toISOString(),
      correction: v.review ? reviewDTO(v.review, v.number, assignment.maxScore) : null,
    })),
  };
}

async function ensureSubmission(userId: string, enrollmentId: string, assignmentId: string) {
  await locate(userId, enrollmentId, assignmentId);
  return prisma.submission.upsert({
    where: { enrollmentId_assignmentId: { enrollmentId, assignmentId } },
    create: { enrollmentId, assignmentId },
    update: {},
  });
}

export async function saveDraft(userId: string, enrollmentId: string, assignmentId: string, body: unknown) {
  const { contenu, liens } = draftSchema.parse(body);
  const sub = await ensureSubmission(userId, enrollmentId, assignmentId);
  await prisma.submission.update({ where: { id: sub.id }, data: { content: contenu, links: [...new Set(liens)] } });
  return getSubmission(userId, enrollmentId, assignmentId);
}

/** Fige le brouillon en une nouvelle version, qui attend la correction de l'enseignant IA. */
export async function submit(userId: string, enrollmentId: string, assignmentId: string) {
  const sub = await ensureSubmission(userId, enrollmentId, assignmentId);
  const attachments = await prisma.attachment.findMany({ where: { submissionId: sub.id, detached: false } });
  if (!sub.content.trim() && attachments.length === 0 && (sub.links as string[]).length === 0) {
    throw badRequest("Ton rendu est vide : écris quelque chose ou joins un fichier.");
  }
  const number = sub.version + 1;
  await prisma.$transaction([
    prisma.submissionVersion.create({ data: { submissionId: sub.id, number, content: sub.content, links: sub.links as string[], attachmentIds: attachments.map((a) => a.id) } }),
    prisma.submission.update({ where: { id: sub.id }, data: { version: number, status: "RENDU" } }),
  ]);
  return getSubmission(userId, enrollmentId, assignmentId);
}

export async function addAttachment(userId: string, enrollmentId: string, assignmentId: string, file: { filename: string; file: Readable & { truncated?: boolean } }) {
  const ext = extname(file.filename).toLowerCase();
  const mime = ALLOWED_TYPES[ext];
  if (!mime) throw badRequest(`Type de fichier refusé (${ext || "sans extension"}). Acceptés : ${Object.keys(ALLOWED_TYPES).join(", ")}.`);
  const sub = await ensureSubmission(userId, enrollmentId, assignmentId);
  const count = await prisma.attachment.count({ where: { submissionId: sub.id, detached: false } });
  if (count >= MAX_ATTACHMENTS) throw badRequest(`${MAX_ATTACHMENTS} pièces jointes au maximum.`);

  const dir = join(env.UPLOAD_DIR, sub.id);
  await mkdir(dir, { recursive: true });
  const path = join(dir, randomUUID() + ext);
  await pipeline(file.file, createWriteStream(path, { mode: 0o600 }));
  if (file.file.truncated) {
    await rm(path, { force: true });
    throw new HttpError(413, "Fichier trop lourd : 20 Mo au maximum.");
  }
  const { size } = await stat(path);
  const name = file.filename.replace(/[\\/\0]/g, "_").slice(0, 200);
  await prisma.attachment.create({ data: { submissionId: sub.id, name, mime, size, path } });
  return getSubmission(userId, enrollmentId, assignmentId);
}

/** Retire une pièce jointe du brouillon ; elle reste conservée si une version rendue la cite. */
export async function removeAttachment(userId: string, attachmentId: string) {
  const att = await prisma.attachment.findUnique({ where: { id: attachmentId }, include: { submission: { include: { enrollment: true, versions: true } } } });
  if (!att || att.submission.enrollment.userId !== userId) throw notFound("Pièce jointe");
  const cited = att.submission.versions.some((v) => (v.attachmentIds as string[]).includes(att.id));
  if (cited) await prisma.attachment.update({ where: { id: att.id }, data: { detached: true } });
  else {
    await prisma.attachment.delete({ where: { id: att.id } });
    await rm(att.path, { force: true });
  }
  return getSubmission(userId, att.submission.enrollmentId, att.submission.assignmentId);
}

/** Pièce jointe d'un rendu de l'utilisateur (l'apprenant lui-même ou son enseignant IA). */
export async function findAttachment(userId: string, attachmentId: string) {
  const att = await prisma.attachment.findUnique({ where: { id: attachmentId }, include: { submission: { include: { enrollment: true } } } });
  if (!att || att.submission.enrollment.userId !== userId) throw notFound("Pièce jointe");
  return att;
}

/** Tous les devoirs des cours suivis, avec l'état du rendu. */
export async function listSubmissions(userId: string): Promise<SubmissionListItemDTO[]> {
  const enrollments = await prisma.enrollment.findMany({ where: { userId, status: { not: "DROPPED" } }, select: { id: true } });
  const out: SubmissionListItemDTO[] = [];
  for (const { id } of enrollments) {
    const ctx = await loadEnrollment(id, userId);
    for (const m of ctx.modules) {
      for (const a of m.assignments) {
        const sub = ctx.submissions.get(a.id);
        if (a.archived && !sub) continue;
        const review = sub?.versions[0]?.review;
        out.push({
          assignment: assignmentRef(ctx, a, m),
          cours: { slug: ctx.course.slug, titre: ctx.course.title },
          enrollmentId: id,
          submissionId: sub?.id ?? null,
          derniereCorrection: review ? { verdict: review.verdict, note: review.score, creeLe: review.createdAt.toISOString() } : null,
        });
      }
    }
  }
  return out.sort((x, y) => x.assignment.echeance.localeCompare(y.assignment.echeance));
}

// ---------- Côté enseignant IA ----------

export const reviewSchema = z.object({
  verdict: z.enum(["VALIDE", "A_REVOIR", "INCOMPRIS"]),
  note: z.number().min(0).max(100).nullable().optional(),
  retour: z.string().trim().min(1).max(20_000).describe("Synthèse en Markdown, adressée à l'apprenant (tutoiement)"),
  pointsForts: z.array(z.string().trim().min(1).max(1000)).max(10).default([]),
  aRetravailler: z.array(z.string().trim().min(1).max(1000)).max(10).default([]),
  pourAllerPlusLoin: z.string().trim().max(2000).nullable().optional(),
});

/** Rendus de l'élève, vus par son enseignant IA. */
export async function aiListSubmissions(userId: string, statut?: string) {
  const subs = await prisma.submission.findMany({
    where: { enrollment: { userId }, version: { gt: 0 }, ...(statut ? { status: statut as never } : {}) },
    orderBy: { updatedAt: "desc" },
    include: { assignment: { include: { module: { include: { course: true } } } }, versions: { orderBy: { number: "desc" }, take: 1, include: { review: true } } },
  });
  return subs.map((s) => ({
    id: s.id,
    statut: s.status,
    version: s.version,
    renduLe: s.versions[0]?.submittedAt.toISOString() ?? null,
    corrige: !!s.versions[0]?.review,
    devoir: s.assignment.title,
    module: `${s.assignment.module.code} · ${s.assignment.module.title}`,
    cours: s.assignment.module.course.slug,
  }));
}

/** Tout ce qu'il faut à l'IA pour corriger : consignes, critères, objectifs, version rendue, historique. */
export async function aiSubmissionDetail(userId: string, submissionId: string) {
  const s = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: {
      enrollment: true,
      attachments: true,
      assignment: { include: { module: { include: { course: true } } } },
      versions: { orderBy: { number: "desc" }, include: { review: { include: { aiTeacher: { select: { name: true } } } } } },
    },
  });
  if (!s || s.enrollment.userId !== userId) throw notFound("Rendu");
  const a = s.assignment;
  const byId = new Map(s.attachments.map((x) => [x.id, x]));
  const [last, ...previous] = s.versions;
  return {
    id: s.id,
    statut: s.status,
    cours: { slug: a.module.course.slug, titre: a.module.course.title },
    module: { code: a.module.code, titre: a.module.title, objectifs: a.module.objectives },
    devoir: {
      titre: a.title,
      type: a.type,
      consignes: a.instructions,
      criteres: a.criteria,
      bareme: a.maxScore,
      echeance: relativeDate(s.enrollment.startDate, a.dueWeek, a.dueDay),
    },
    versionACorriger: last
      ? {
          version: last.number,
          renduLe: last.submittedAt.toISOString(),
          contenu: last.content,
          liens: last.links,
          piecesJointes: (last.attachmentIds as string[])
            .map((id) => byId.get(id))
            .filter((x) => !!x)
            .map((x) => ({ id: x.id, nom: x.name, type: x.mime, taille: x.size, url: `${env.PUBLIC_URL}/api/ai/attachments/${x.id}` })),
          dejaCorrigee: last.review ? reviewDTO(last.review, last.number, a.maxScore) : null,
        }
      : null,
    versionsPrecedentes: previous.map((v) => ({ version: v.number, contenu: v.content, correction: v.review ? reviewDTO(v.review, v.number, a.maxScore) : null })),
  };
}

/** Enregistre (ou remplace) la correction de la dernière version rendue. */
export async function aiReview(teacher: { userId: string; aiTeacherId: string }, submissionId: string, body: unknown) {
  const input = reviewSchema.parse(body);
  const s = await prisma.submission.findUnique({
    where: { id: submissionId },
    include: { enrollment: true, assignment: true, versions: { orderBy: { number: "desc" }, take: 1 } },
  });
  if (!s || s.enrollment.userId !== teacher.userId) throw notFound("Rendu");
  const version = s.versions[0];
  if (!version) throw badRequest("Ce rendu n'a pas encore été rendu : il n'y a rien à corriger.");
  if (input.note != null && input.note > s.assignment.maxScore) throw badRequest(`La note dépasse le barème (${s.assignment.maxScore}).`);

  const data = {
    aiTeacherId: teacher.aiTeacherId,
    score: input.note ?? null,
    verdict: input.verdict,
    feedback: input.retour,
    strengths: input.pointsForts,
    toImprove: input.aRetravailler,
    furtherGoing: input.pourAllerPlusLoin ?? null,
  };
  await prisma.$transaction([
    prisma.review.upsert({ where: { versionId: version.id }, create: { versionId: version.id, ...data }, update: { ...data, createdAt: new Date() } }),
    prisma.submission.update({ where: { id: s.id }, data: { status: input.verdict === "VALIDE" ? "VALIDE" : "A_REVOIR" } }),
  ]);
  const note = input.note != null ? ` · ${input.note}/${s.assignment.maxScore}` : "";
  await logAiActivity(teacher.aiTeacherId, "correction", `A corrigé « ${s.assignment.title} » (version ${version.number}) : ${input.verdict.replace("_", " ").toLowerCase()}${note}`);
  return { ok: true, version: version.number, statut: input.verdict === "VALIDE" ? "VALIDE" : "A_REVOIR" };
}
