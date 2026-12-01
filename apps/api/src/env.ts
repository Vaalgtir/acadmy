import { fileURLToPath } from "node:url";
import { todayInParis } from "@acadmy/core";

try {
  process.loadEnvFile(fileURLToPath(new URL("../.env", import.meta.url)));
} catch {
  // Pas de fichier .env : on s'appuie sur les variables déjà définies.
}

function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Variable d'environnement manquante : ${key}`);
  return value;
}

function strongSecret(key: string): string {
  const value = required(key);
  if (value.length < 32 || /change-me/i.test(value)) {
    throw new Error(`${key} est trop faible : génère-le avec « openssl rand -base64 32 ».`);
  }
  return value;
}

const isProduction = process.env.NODE_ENV === "production";
/** Origines autorisées du front, séparées par des virgules. La première est l'adresse publique d'Acadmy. */
const webOrigins = (process.env.WEB_ORIGIN ?? "http://localhost:8088")
  .split(",")
  .map((v) => v.trim())
  .filter(Boolean)
  .map((v) => new URL(v).origin);
const authUrl = new URL(process.env.BETTER_AUTH_URL ?? webOrigins[0]).origin;

if (isProduction && (webOrigins.some((o) => !o.startsWith("https://")) || !authUrl.startsWith("https://"))) {
  throw new Error("En production, WEB_ORIGIN et BETTER_AUTH_URL doivent être en https:// (cookies sécurisés).");
}

const trustProxy = Number(process.env.TRUST_PROXY ?? 0);
const today = process.env.ACADMY_TODAY?.trim();
if (today && !/^\d{4}-\d{2}-\d{2}$/.test(today)) throw new Error("ACADMY_TODAY doit être au format AAAA-MM-JJ.");

export const env = {
  isProduction,
  DATABASE_URL: required("DATABASE_URL"),
  BETTER_AUTH_SECRET: strongSecret("BETTER_AUTH_SECRET"),
  BETTER_AUTH_URL: authUrl,
  WEB_ORIGINS: webOrigins,
  /** Adresse publique de la plateforme, donnée à l'IA dans l'encart de connexion. */
  PUBLIC_URL: webOrigins[0],
  /** Mode d'emploi de l'enseignant IA, sur GitHub (le même texte est servi par /api/ai/guide). */
  GUIDE_URL: process.env.GUIDE_URL ?? "https://github.com/Vaalgtir/acadmy/blob/main/docs/ENSEIGNANT-IA.md",
  GUIDE_PATH: process.env.GUIDE_PATH ?? fileURLToPath(new URL("../../../docs/ENSEIGNANT-IA.md", import.meta.url)),
  PORT: Number(process.env.PORT ?? 3100),
  HOST: process.env.HOST ?? "127.0.0.1",
  TRUST_PROXY: Number.isInteger(trustProxy) && trustProxy > 0 ? trustProxy : false,
  SIGNUP_ENABLED: process.env.SIGNUP_ENABLED !== "false",
  UPLOAD_DIR: process.env.UPLOAD_DIR ?? fileURLToPath(new URL("../uploads", import.meta.url)),
  /** Comptes administrateurs (modération de la bibliothèque), e-mails séparés par des virgules. */
  ADMIN_EMAILS: (process.env.ADMIN_EMAILS ?? "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean),
  /** Développement : compte de démonstration créé au démarrage, avec les cours de IMPORT_COURSES_DIR. */
  DEMO_EMAIL: process.env.DEMO_EMAIL?.trim() || null,
  DEMO_PASSWORD: process.env.DEMO_PASSWORD ?? "",
  IMPORT_COURSES_DIR: process.env.IMPORT_COURSES_DIR?.trim() || null,
  /** Date du jour forcée (démonstration, tests). Par défaut : la date de Paris. */
  today: () => today || todayInParis(),
};
