import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "./db";
import { env } from "./env";

export const auth = betterAuth({
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: env.WEB_ORIGINS,
  emailAndPassword: {
    enabled: true,
    // Inscription ouverte à tous (désactivable avec SIGNUP_ENABLED=false).
    disableSignUp: !env.SIGNUP_ENABLED,
    minPasswordLength: 10,
    maxPasswordLength: 128,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 jours : un cours se suit sur des mois
    updateAge: 60 * 60 * 24,
    freshAge: 60 * 10,
  },
  user: {
    deleteUser: { enabled: true },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 60,
    customRules: {
      "/sign-in/email": { window: 60, max: 5 },
      "/sign-up/email": { window: 60 * 60, max: 5 },
      "/delete-user": { window: 60, max: 3 },
      "/change-password": { window: 60, max: 3 },
    },
  },
  advanced: {
    // L'API réécrit cet en-tête avec l'IP vue par Fastify : un client ne peut pas usurper son IP.
    ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
    defaultCookieAttributes: { httpOnly: true, sameSite: "lax", secure: env.isProduction },
  },
  databaseHooks: {
    user: {
      create: {
        // L'enseignant IA naît avec le compte. Son jeton est généré à l'écran de bienvenue,
        // le seul moment où il peut être montré en clair.
        after: async (user) => {
          await prisma.aiTeacher.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
          if (env.ADMIN_EMAILS.includes(user.email.toLowerCase())) {
            await prisma.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
          }
        },
      },
    },
  },
});
