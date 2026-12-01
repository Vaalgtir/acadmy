import { useState } from "react";
import { Icon } from "./Icon";

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export function CopyButton({ text, label = "Copier", dark = false }: { text: string; label?: string; dark?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={`btn petit ${dark ? "" : "secondaire"}`}
      onClick={async () => {
        if (await copy(text)) {
          setDone(true);
          setTimeout(() => setDone(false), 2000);
        }
      }}
    >
      <Icon name={done ? "check" : "copier"} size={15} stroke={2.2} />
      {done ? "Copié" : label}
    </button>
  );
}

/** L'encart à coller dans l'IA : affiché en clair une seule fois, juste après la création du jeton. */
export function Encart({ texte }: { texte: string }) {
  return (
    <div className="encart">
      <div className="ligne entre">
        <span className="surtitre" style={{ color: "var(--gris-300)" }}>
          Encart de connexion
        </span>
        <CopyButton text={texte} dark />
      </div>
      <pre>{texte}</pre>
    </div>
  );
}

type Tab = "web" | "code" | "api";

/** Instructions selon l'IA utilisée. `jeton` n'est connu que juste après sa création. */
export function ConnectGuide({ urls, jeton }: { urls: { plateforme: string; mcp: string; guide: string }; jeton: string | null }) {
  const [tab, setTab] = useState<Tab>("web");
  const tok = jeton ?? "acd_…";
  const mcpUrl = jeton ? `${urls.mcp}/${jeton}` : `${urls.mcp}/acd_…`;
  const content: Record<Tab, { steps: string[]; code: string }> = {
    web: {
      steps: [
        "Dans Claude.ai (Réglages › Connecteurs) ou ChatGPT (Paramètres › Connecteurs), ajoute un connecteur personnalisé avec l'adresse ci-dessous.",
        "Colle ensuite ton encart dans une conversation : ton IA retient qui elle est et quoi faire.",
        "Quand tu as rendu un devoir, dis-lui simplement « va voir mon rendu ».",
      ],
      code: mcpUrl,
    },
    code: {
      steps: [
        "Ajoute le serveur MCP à Claude Code avec la commande ci-dessous.",
        "Ou colle simplement ton encart : Claude Code lira le mode d'emploi et appellera l'API. La skill « acadmy-enseignant » (dossier skills/ du dépôt GitHub) automatise tout.",
        "Dis « va voir mon rendu » dans n'importe quel projet.",
      ],
      code: `claude mcp add --transport http --scope user acadmy ${urls.mcp} \\\n  --header "Authorization: Bearer ${tok}"`,
    },
    api: {
      steps: ["Envoie le jeton dans l'en-tête Authorization de chaque requête.", "Le mode d'emploi complet est servi par /api/ai/guide.", "Le format de cours est décrit par /api/ai/course-format."],
      code: `curl -H "Authorization: Bearer ${tok}" \\\n  ${urls.plateforme}/api/ai/submissions`,
    },
  };
  const c = content[tab];
  return (
    <div className="pile" style={{ "--gap": "14px" } as React.CSSProperties}>
      <div className="onglets" role="tablist" aria-label="Choisir ton IA">
        {(
          [
            ["web", "Claude.ai / ChatGPT"],
            ["code", "Claude Code"],
            ["api", "API"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>
            {label}
          </button>
        ))}
      </div>
      <ol className="pile" style={{ "--gap": "8px", margin: 0, paddingLeft: 20 } as React.CSSProperties}>
        {c.steps.map((s) => (
          <li key={s} className="texte-secondaire">
            {s}
          </li>
        ))}
      </ol>
      <div className="pile" style={{ "--gap": "8px" } as React.CSSProperties}>
        <pre className="code">{c.code}</pre>
        <div className="ligne entre">
          {tab === "web" && jeton ? <span className="aide">Cette adresse contient ta clé : garde-la pour toi.</span> : <span />}
          {jeton && <CopyButton text={c.code.replace(/\\\n\s+/g, "")} />}
        </div>
      </div>
    </div>
  );
}
