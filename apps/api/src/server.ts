import { buildApp } from "./app";
import { prisma } from "./db";
import { env } from "./env";
import { seed } from "./seed";

const app = buildApp();

const shutdown = async () => {
  await app.close();
  await prisma.$disconnect();
  process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

await app.listen({ port: env.PORT, host: env.HOST });
await seed(app.log).catch((e) => app.log.error(e, "Données de démonstration non créées"));
