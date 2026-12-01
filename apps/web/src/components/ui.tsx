import { dayOfMonth, monthShort, type SubmissionStatus, type Verdict } from "@acadmy/core";
import { useEffect, useState, type ReactNode } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Mascotte, type Pose } from "./Mascotte";

export function Markdown({ children }: { children: string }) {
  // react-markdown n'interprète pas le HTML brut : un contenu importé ne peut pas injecter de script.
  return (
    <div className="markdown">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={{ a: ({ href, children: c }) => <a href={href} target="_blank" rel="noreferrer noopener">{c}</a> }}>
        {children}
      </ReactMarkdown>
    </div>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  return (
    <div className="progres" role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function DateBox({ date, tone = "encre", top }: { date: string; tone?: "encre" | "corail" | "neutre"; top?: string }) {
  return (
    <div className={`boite-date ${tone === "encre" ? "" : tone}`}>
      <span className="mois">{top ?? monthShort(date)}</span>
      <span className="jour">{dayOfMonth(date)}</span>
    </div>
  );
}

export function Loading() {
  return (
    <div className="chargement" role="status">
      <Mascotte pose="reflechit" size={88} />
      <span className="sr-only">Chargement…</span>
    </div>
  );
}

export function Empty({ pose = "reflechit", title, children }: { pose?: Pose; title: string; children?: ReactNode }) {
  return (
    <div className="vide">
      <Mascotte pose={pose} size={96} />
      <h3 style={{ fontSize: 20 }}>{title}</h3>
      {children}
    </div>
  );
}

export function ErrorBox({ error }: { error: unknown }) {
  const e = error as { message?: string; details?: string[] } | null;
  if (!e) return null;
  return (
    <div className="erreur" role="alert">
      {e.message ?? "Une erreur est survenue."}
      {e.details?.length ? (
        <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
          {e.details.slice(0, 12).map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const STATUTS: Record<SubmissionStatus, { label: string; tone: string }> = {
  BROUILLON: { label: "Brouillon", tone: "" },
  RENDU: { label: "En attente de correction", tone: "encre" },
  VALIDE: { label: "Validé", tone: "succes" },
  A_REVOIR: { label: "À revoir", tone: "corail" },
};

export function StatusBadge({ statut }: { statut: SubmissionStatus | null }) {
  const s = STATUTS[statut ?? "BROUILLON"];
  return <span className={`badge ${s.tone}`}>{statut ? s.label : "À faire"}</span>;
}

export const VERDICTS: Record<Verdict, { label: string; tone: string; pose: Pose }> = {
  VALIDE: { label: "Validé", tone: "succes", pose: "bravo" },
  A_REVOIR: { label: "À revoir", tone: "corail", pose: "reflechit" },
  INCOMPRIS: { label: "Consigne mal comprise", tone: "corail", pose: "reflechit" },
};

/** « Dans 12 jours », « Demain », « Aujourd'hui », « En retard de 3 jours ». */
export function dueLabel(jours: number) {
  if (jours === 0) return "Aujourd'hui";
  if (jours === 1) return "Demain";
  if (jours > 1) return `Dans ${jours} jours`;
  return jours === -1 ? "En retard d'un jour" : `En retard de ${-jours} jours`;
}

/** Petit message éphémère en bas de l'écran. */
export function useToast() {
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 2600);
    return () => clearTimeout(t);
  }, [message]);
  const node = message ? (
    <div className="toast" role="status">
      {message}
    </div>
  ) : null;
  return [node, setMessage] as const;
}

export function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}
