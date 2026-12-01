import { readFile } from "node:fs/promises";
import { courseJsonSchema } from "@acadmy/core";
import { z } from "zod";
import { prisma } from "../db";
import { env } from "../env";
import { notFound } from "../errors";
import { logAiActivity, type AiIdentity } from "../tokens";
import { assertAuthor, importCourse } from "./import";
import { aiListSubmissions, aiReview, aiSubmissionDetail, findAttachment, reviewSchema } from "./submissions";
import { courseSummaries } from "./views";

/**
 * Les outils de l'enseignant IA. Une seule définition, exposée deux fois : en API REST (/api/ai/…)
 * et en serveur MCP (/mcp). Chaque outil agit au nom de l'élève à qui appartient le jeton.
 */

export type ToolContent = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string } | { type: "resource"; resource: { uri: string; mimeType: string; blob: string } };

interface Tool<S extends z.ZodType> {
  name: string;
  title: string;
  description: string;
  input: S;
  run: (who: AiIdentity, input: z.output<S>) => Promise<unknown>;
}

const tool = <S extends z.ZodType>(t: Tool<S>) => t as unknown as Tool<z.ZodType>;

export const tools: Tool<z.ZodType>[] = [
  tool({
    name: "profil",
    title: "Qui suis-je ?",
    description: "Ton identité d'enseignant, ton élève, ses cours et le nombre de rendus qui attendent une correction. Appelle-le en premier.",
    input: z.object({}),
    run: async (who) => {
      const user = await prisma.user.findUniqueOrThrow({ where: { id: who.userId } });
      const courses = await courseSummaries(who.userId, { OR: [{ authorId: who.userId }, { enrollments: { some: { userId: who.userId } } }] });
      const pending = await prisma.submission.count({ where: { enrollment: { userId: who.userId }, status: "RENDU" } });
      return {
        enseignant: who.teacherName,
        eleve: user.name,
        aujourdhui: env.today(),
        rendusACorriger: pending,
        cours: courses.map((c) => ({ slug: c.slug, titre: c.titre, auteur: c.estAuteur ? "l'élève" : c.auteur, visibilite: c.visibilite, inscription: c.inscription })),
        modeDEmploi: env.GUIDE_URL,
      };
    },
  }),
  tool({
    name: "lister_rendus",
    title: "Lister les rendus",
    description: "Rendus de l'élève. Par défaut, ceux qui attendent une correction (statut RENDU).",
    input: z.object({ statut: z.enum(["RENDU", "VALIDE", "A_REVOIR", "TOUS"]).default("RENDU") }),
    run: async (who, { statut }) => aiListSubmissions(who.userId, statut === "TOUS" ? undefined : statut),
  }),
  tool({
    name: "lire_rendu",
    title: "Lire un rendu",
    description: "Consignes, critères, objectifs du module, texte rendu, liens, pièces jointes et corrections précédentes d'un rendu.",
    input: z.object({ id: z.string().min(1) }),
    run: async (who, { id }) => aiSubmissionDetail(who.userId, id),
  }),
  tool({
    name: "lire_piece_jointe",
    title: "Lire une pièce jointe",
    description: "Contenu d'une pièce jointe d'un rendu. Les notebooks sont convertis en texte lisible (cellules et sorties).",
    input: z.object({ id: z.string().min(1) }),
    run: async (who, { id }) => readAttachmentForAi(who.userId, id),
  }),
  tool({
    name: "corriger_rendu",
    title: "Corriger un rendu",
    description:
      "Enregistre ta correction de la dernière version rendue : verdict (VALIDE, A_REVOIR, INCOMPRIS), note sur le barème, retour en Markdown adressé à l'élève (tutoiement), points forts, points à retravailler et une piste pour aller plus loin. Une nouvelle correction remplace la précédente pour la même version.",
    input: reviewSchema.extend({ id: z.string().min(1) }),
    run: async (who, { id, ...review }) => aiReview(who, id, review),
  }),
  tool({
    name: "lister_cours",
    title: "Lister les cours",
    description: "Cours que l'élève suit ou dont il est l'auteur.",
    input: z.object({}),
    run: async (who) => courseSummaries(who.userId, { OR: [{ authorId: who.userId }, { enrollments: { some: { userId: who.userId } } }] }),
  }),
  tool({
    name: "lire_cours",
    title: "Lire un cours",
    description: "Le fichier complet d'un cours (format d'import), pour le relire avant une correction ou le modifier.",
    input: z.object({ slug: z.string().min(1) }),
    run: async (who, { slug }) => {
      const course = await prisma.course.findUnique({ where: { slug }, include: { enrollments: { where: { userId: who.userId }, select: { id: true } } } });
      if (!course || (course.authorId !== who.userId && course.enrollments.length === 0)) throw notFound("Cours");
      return { slug, version: course.version, visibilite: course.visibility, auteur: course.authorId === who.userId, cours: course.source };
    },
  }),
  tool({
    name: "format_de_cours",
    title: "Format de cours",
    description: "Le JSON Schema du format d'import d'un cours. Lis-le avant d'écrire un cours.",
    input: z.object({}),
    run: async () => courseJsonSchema(),
  }),
  tool({
    name: "importer_cours",
    title: "Importer un cours",
    description:
      "Crée ou met à jour un cours de l'élève (il en devient l'auteur et y est inscrit). `contenu` est le cours en YAML ou en JSON, au format décrit par format_de_cours. L'import est idempotent : réimporter le même slug met le cours à jour sans perdre la progression.",
    input: z.object({ contenu: z.union([z.string().min(1).max(1_000_000), z.record(z.string(), z.unknown())]) }),
    run: async (who, { contenu }) => {
      const result = await importCourse(who.userId, contenu);
      await logAiActivity(who.aiTeacherId, "import", `A ${result.cree ? "importé" : "mis à jour"} « ${result.titre} » (version ${result.version})`);
      return result;
    },
  }),
  tool({
    name: "publier_cours",
    title: "Publier ou dépublier un cours",
    description: "Rend un cours de l'élève public (visible dans la bibliothèque) ou privé. À faire seulement si l'élève le demande.",
    input: z.object({ slug: z.string().min(1), visibilite: z.enum(["PUBLIC", "PRIVATE"]) }),
    run: async (who, { slug, visibilite }) => {
      const course = await assertAuthor(who.userId, slug);
      await prisma.course.update({ where: { id: course.id }, data: { visibility: visibilite } });
      await logAiActivity(who.aiTeacherId, "publication", `A rendu « ${course.title} » ${visibilite === "PUBLIC" ? "public" : "privé"}`);
      return { ok: true, slug, visibilite };
    },
  }),
];

export const toolByName = new Map(tools.map((t) => [t.name, t]));

export async function runTool(who: AiIdentity, name: string, args: unknown) {
  const t = toolByName.get(name);
  if (!t) throw notFound(`Outil « ${name} »`);
  return t.run(who, t.input.parse(args ?? {}));
}

const TEXT_TYPES = new Set(["text/markdown", "text/plain", "text/csv", "text/x-python"]);

/** Contenu d'une pièce jointe sous une forme qu'un modèle peut lire. */
export async function readAttachmentForAi(userId: string, id: string): Promise<{ nom: string; type: string; content: ToolContent[] }> {
  const att = await findAttachment(userId, id);
  const buf = await readFile(att.path);
  const head = { nom: att.name, type: att.mime };
  if (att.mime === "application/x-ipynb+json") return { ...head, content: [{ type: "text", text: notebookToText(buf.toString("utf8")) }] };
  if (TEXT_TYPES.has(att.mime)) return { ...head, content: [{ type: "text", text: truncate(buf.toString("utf8")) }] };
  if (att.mime.startsWith("image/") && att.mime !== "image/svg+xml") return { ...head, content: [{ type: "image", data: buf.toString("base64"), mimeType: att.mime }] };
  if (att.mime === "image/svg+xml") return { ...head, content: [{ type: "text", text: truncate(buf.toString("utf8")) }] };
  return { ...head, content: [{ type: "resource", resource: { uri: `${env.PUBLIC_URL}/api/ai/attachments/${att.id}`, mimeType: att.mime, blob: buf.toString("base64") } }] };
}

const LIMIT = 200_000;
const truncate = (s: string) => (s.length > LIMIT ? `${s.slice(0, LIMIT)}\n\n[… tronqué : ${s.length - LIMIT} caractères de plus]` : s);

/** Notebook Jupyter → texte : cellules Markdown, code et sorties textuelles (les images sont signalées). */
export function notebookToText(json: string) {
  try {
    const nb = JSON.parse(json) as { cells?: { cell_type: string; source: string | string[]; outputs?: { output_type: string; text?: string | string[]; data?: Record<string, unknown>; ename?: string; evalue?: string }[] }[] };
    const join = (v: string | string[] | undefined) => (Array.isArray(v) ? v.join("") : (v ?? ""));
    const parts = (nb.cells ?? []).map((cell, i) => {
      const src = join(cell.source);
      if (cell.cell_type !== "code") return `--- Cellule ${i + 1} (texte) ---\n${src}`;
      const outs = (cell.outputs ?? []).map((o) => {
        if (o.output_type === "error") return `[erreur] ${o.ename}: ${o.evalue}`;
        if (o.text) return join(o.text);
        const data = o.data ?? {};
        if (data["text/plain"]) return join(data["text/plain"] as string | string[]);
        if (Object.keys(data).some((k) => k.startsWith("image/"))) return "[graphique]";
        return "";
      });
      return `--- Cellule ${i + 1} (code) ---\n${src}${outs.filter(Boolean).length ? `\n>>> sortie :\n${outs.filter(Boolean).join("\n")}` : ""}`;
    });
    return truncate(parts.join("\n\n"));
  } catch {
    return truncate(json);
  }
}
