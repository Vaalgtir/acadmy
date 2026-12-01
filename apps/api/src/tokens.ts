import { createHash, randomBytes } from "node:crypto";
import { prisma } from "./db";

/**
 * Jetons de l'enseignant IA : « acd_ » suivi de 32 caractères aléatoires. Seule l'empreinte SHA-256
 * est stockée ; le jeton en clair n'est montré qu'une fois, à sa création.
 */

const PREFIX = "acd_";

export const hashToken = (raw: string) => createHash("sha256").update(raw).digest("hex");

export const looksLikeToken = (raw: string) => /^acd_[A-Za-z0-9_-]{32}$/.test(raw);

export async function ensureAiTeacher(userId: string) {
  return prisma.aiTeacher.upsert({ where: { userId }, update: {}, create: { userId } });
}

/** Crée un nouveau jeton et révoque les précédents : un seul jeton actif par enseignant. */
export async function issueToken(userId: string) {
  const teacher = await ensureAiTeacher(userId);
  const raw = PREFIX + randomBytes(24).toString("base64url");
  await prisma.$transaction([
    prisma.aiToken.updateMany({ where: { aiTeacherId: teacher.id, revokedAt: null }, data: { revokedAt: new Date() } }),
    prisma.aiToken.create({ data: { aiTeacherId: teacher.id, hash: hashToken(raw), prefix: raw.slice(0, 8) } }),
  ]);
  return { raw, teacher };
}

export async function revokeTokens(userId: string) {
  const teacher = await ensureAiTeacher(userId);
  await prisma.aiToken.updateMany({ where: { aiTeacherId: teacher.id, revokedAt: null }, data: { revokedAt: new Date() } });
}

export interface AiIdentity {
  userId: string;
  aiTeacherId: string;
  teacherName: string;
}

/** Résout un jeton en identité ; `null` s'il est inconnu ou révoqué. */
export async function authenticateToken(raw: string): Promise<AiIdentity | null> {
  if (!looksLikeToken(raw)) return null;
  const token = await prisma.aiToken.findUnique({ where: { hash: hashToken(raw) }, include: { aiTeacher: true } });
  if (!token || token.revokedAt) return null;
  // Dernière utilisation : mise à jour au plus une fois par minute.
  if (!token.lastUsedAt || Date.now() - token.lastUsedAt.getTime() > 60_000) {
    await prisma.aiToken.update({ where: { id: token.id }, data: { lastUsedAt: new Date() } });
  }
  return { userId: token.aiTeacher.userId, aiTeacherId: token.aiTeacherId, teacherName: token.aiTeacher.name };
}

export async function logAiActivity(aiTeacherId: string, kind: string, summary: string) {
  await prisma.aiActivity.create({ data: { aiTeacherId, kind, summary: summary.slice(0, 300) } });
}
