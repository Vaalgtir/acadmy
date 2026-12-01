import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { z } from "zod";
import { HttpError } from "../errors";
import { tools, toolByName, type ToolContent } from "../services/ai-tools";
import { authenticateToken } from "../tokens";
import { bearer } from "./ai";

/**
 * Serveur MCP distant (transport HTTP « streamable », sans état, réponses JSON). Il permet de brancher
 * Claude.ai, ChatGPT ou Claude Code sur l'enseignant IA. Authentification : en-tête
 * « Authorization: Bearer acd_… » ou, pour les clients qui n'acceptent qu'une URL, /mcp/acd_….
 */

const PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"];

const INSTRUCTIONS = [
  "Tu es l'enseignant d'un apprenant sur Acadmy, une plateforme de suivi de cours.",
  "Commence par l'outil `profil`. Pour corriger : `lister_rendus`, puis `lire_rendu` (et `lire_piece_jointe` pour chaque fichier), puis `corriger_rendu`.",
  "Juge le rendu au regard des consignes, des critères et des objectifs du module. Tutoie l'élève, sois exigeant et bienveillant, cite des passages précis.",
  "Pour créer un cours : lis `format_de_cours`, écris le cours en YAML et appelle `importer_cours`.",
].join(" ");

interface RpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

const rpcError = (id: RpcRequest["id"], code: number, message: string) => ({ jsonrpc: "2.0" as const, id: id ?? null, error: { code, message } });

const inputSchemas = new Map(tools.map((t) => [t.name, z.toJSONSchema(t.input, { io: "input", unrepresentable: "any" })]));

export async function mcpRoutes(app: FastifyInstance) {
  const handler = async (req: FastifyRequest, reply: FastifyReply) => {
    const raw = (req.params as { token?: string }).token ?? bearer(req);
    const who = raw ? await authenticateToken(raw) : null;
    if (!who) {
      return reply
        .code(401)
        .header("www-authenticate", 'Bearer realm="acadmy"')
        .send(rpcError(null, -32001, "Jeton d'enseignant manquant ou invalide : génère un encart dans Acadmy, rubrique « Mon enseignant IA »."));
    }

    const body = req.body as RpcRequest | RpcRequest[];
    const batch = Array.isArray(body) ? body : [body];
    const responses = [];
    for (const msg of batch) {
      if (!msg || msg.jsonrpc !== "2.0" || typeof msg.method !== "string") {
        responses.push(rpcError(null, -32600, "Requête JSON-RPC invalide"));
        continue;
      }
      // Notification : pas de réponse attendue.
      if (msg.id === undefined) continue;
      try {
        responses.push({ jsonrpc: "2.0", id: msg.id, result: await dispatch(who, msg, req) });
      } catch (e) {
        responses.push(rpcError(msg.id, -32603, (e as Error).message));
      }
    }
    if (responses.length === 0) return reply.code(202).send();
    return reply.type("application/json").send(Array.isArray(body) ? responses : responses[0]);
  };

  app.post("/mcp", handler);
  app.post("/mcp/:token", handler);
  // Pas de flux SSE ni de session : ce serveur ne pousse rien vers le client.
  for (const url of ["/mcp", "/mcp/:token"]) {
    app.get(url, async (_req, reply) => reply.code(405).header("allow", "POST").send());
    app.delete(url, async (_req, reply) => reply.code(405).header("allow", "POST").send());
  }
}

async function dispatch(who: NonNullable<Awaited<ReturnType<typeof authenticateToken>>>, msg: RpcRequest, req: FastifyRequest) {
  switch (msg.method) {
    case "initialize": {
      const asked = String(msg.params?.protocolVersion ?? "");
      return {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "acadmy", title: `Acadmy — ${who.teacherName}`, version: "0.1.0" },
        instructions: INSTRUCTIONS,
      };
    }
    case "ping":
      return {};
    case "tools/list":
      return { tools: tools.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: inputSchemas.get(t.name) })) };
    case "tools/call": {
      const name = String(msg.params?.name ?? "");
      const tool = toolByName.get(name);
      if (!tool) throw new Error(`Outil inconnu : ${name}`);
      const parsed = tool.input.safeParse(msg.params?.arguments ?? {});
      if (!parsed.success) {
        return { isError: true, content: [{ type: "text", text: `Arguments invalides : ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join(" ; ")}` }] };
      }
      try {
        const result = await tool.run(who, parsed.data);
        if (name === "lire_piece_jointe") {
          const r = result as { nom: string; type: string; content: ToolContent[] };
          return { content: [{ type: "text", text: `Pièce jointe « ${r.nom} » (${r.type})` }, ...r.content] };
        }
        return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }] };
      } catch (e) {
        const err = e as HttpError & { issues?: unknown };
        const details = err.details ? `\n${JSON.stringify(err.details, null, 2)}` : "";
        req.log.info({ tool: name, err: err.message }, "outil MCP en erreur");
        return { isError: true, content: [{ type: "text", text: `${err.message}${details}` }] };
      }
    }
    default:
      throw Object.assign(new Error(`Méthode non prise en charge : ${msg.method}`), { code: -32601 });
  }
}
