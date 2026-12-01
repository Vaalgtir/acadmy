import { formatLong, type ReviewDTO, type SubmissionDTO } from "@acadmy/core";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { Icon } from "../components/Icon";
import { Mascotte } from "../components/Mascotte";
import { dueLabel, ErrorBox, formatSize, Loading, Markdown, StatusBadge, useToast, VERDICTS } from "../components/ui";
import { useSubmission, useSubmissionMutations } from "../lib/queries";

const ACCEPT = ".pdf,.ipynb,.md,.txt,.csv,.py,.png,.jpg,.jpeg,.webp,.svg";

export function SubmissionPage() {
  const { enrollmentId = "", assignmentId = "" } = useParams();
  const { data, isPending, error } = useSubmission(enrollmentId, assignmentId);
  if (isPending) return <Loading />;
  if (!data) return <ErrorBox error={error} />;
  return <SubmissionView key={data.id ?? "nouveau"} sub={data} enrollmentId={enrollmentId} assignmentId={assignmentId} />;
}

function SubmissionView({ sub, enrollmentId, assignmentId }: { sub: SubmissionDTO; enrollmentId: string; assignmentId: string }) {
  const m = useSubmissionMutations(enrollmentId, assignmentId);
  const [contenu, setContenu] = useState(sub.contenu);
  const [liens, setLiens] = useState(sub.liens);
  const [lien, setLien] = useState("");
  const [preview, setPreview] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(sub.modifieLe);
  const [toast, setToast] = useToast();
  const fileInput = useRef<HTMLInputElement>(null);
  const a = sub.assignment;
  const last = sub.versions[0] ?? null;
  const review = sub.versions.find((v) => v.correction)?.correction ?? null;
  const dirty = contenu !== sub.contenu || JSON.stringify(liens) !== JSON.stringify(sub.liens);
  const changedSinceSubmit = !!last && (last.contenu !== contenu || JSON.stringify(last.liens) !== JSON.stringify(liens) || last.pieces.map((p) => p.id).join() !== sub.pieces.map((p) => p.id).join());

  // Enregistrement automatique du brouillon, 1,2 s après la dernière frappe.
  useEffect(() => {
    if (!dirty) return;
    const t = setTimeout(() => m.save.mutate({ contenu, liens }, { onSuccess: (s) => setSavedAt(s.modifieLe) }), 1200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contenu, liens]);

  const addLink = () => {
    const v = lien.trim();
    if (!v) return;
    try {
      const u = new URL(v);
      if (!/^https?:$/.test(u.protocol)) throw new Error();
      if (!liens.includes(v)) setLiens([...liens, v]);
      setLien("");
    } catch {
      setToast("Ce lien n'est pas une adresse web valide (https://…).");
    }
  };

  const rendre = async () => {
    if (dirty) await m.save.mutateAsync({ contenu, liens });
    m.submit.mutate(undefined, { onSuccess: () => setToast(`Rendu ! Dis à ton IA « va voir mon rendu ».`) });
  };

  const canSubmit = (sub.statut !== "RENDU" || changedSinceSubmit) && (contenu.trim() || sub.pieces.length || liens.length);

  return (
    <div className="conteneur page">
      {toast}
      <div className="pile" style={{ "--gap": "8px" } as React.CSSProperties}>
        <span className="discret">
          <Link to="/rendus" style={{ textDecoration: "none" }}>
            Rendus
          </Link>{" "}
          › {a.cours.titre} › {a.module.code}
        </span>
        <div className="ligne entre">
          <h1 style={{ fontSize: "clamp(28px, 3.4vw, 36px)" }}>{a.titre}</h1>
          <StatusBadge statut={sub.version ? sub.statut : null} />
        </div>
        <span className="discret">
          À rendre le {formatLong(a.echeance, true)} ({dueLabel(a.joursRestants).toLowerCase()})
          {last ? ` · version ${last.version} rendue le ${new Date(last.renduLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}` : ""}
        </span>
      </div>

      <div className="grille-principale">
        <main>
          {review && <ReviewCard review={review} />}

          <section className="carte" style={{ overflow: "hidden" }}>
            <div className="onglets" role="tablist" aria-label="Mode d'édition" style={{ padding: "0 12px" }}>
              <button type="button" role="tab" aria-selected={!preview} onClick={() => setPreview(false)}>
                Écrire
              </button>
              <button type="button" role="tab" aria-selected={preview} onClick={() => setPreview(true)}>
                Aperçu
              </button>
              <span className="discret" style={{ marginLeft: "auto", alignSelf: "center", paddingRight: 10, whiteSpace: "nowrap" }}>
                {m.save.isPending ? "Enregistrement…" : dirty ? "Modifications en cours" : savedAt ? `Enregistré à ${new Date(savedAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}` : ""}
              </span>
            </div>
            {preview ? (
              <div style={{ padding: "18px 22px", minHeight: 380 }}>{contenu.trim() ? <Markdown>{contenu}</Markdown> : <p className="discret">Rien à afficher pour l'instant.</p>}</div>
            ) : (
              <>
                <label htmlFor="contenu" className="sr-only">
                  Texte du rendu (Markdown)
                </label>
                <textarea
                  id="contenu"
                  value={contenu}
                  onChange={(e) => setContenu(e.target.value)}
                  placeholder={"## Ce qu'est un modèle\n\nÉcris ta fiche ici, en Markdown : titres avec ##, listes avec -, **gras**, *italique*…"}
                  style={{ width: "100%", minHeight: 380, border: "none", resize: "vertical", padding: "18px 22px", fontFamily: "var(--mono)", fontSize: 14.5, lineHeight: 1.65, outline: "none", display: "block" }}
                />
              </>
            )}
          </section>

          <section className="carte carte-pad pile" style={{ "--gap": "14px" } as React.CSSProperties}>
            <h2 style={{ fontSize: 18 }}>Pièces jointes</h2>
            {sub.pieces.length > 0 && (
              <div className="liste-lignes">
                {sub.pieces.map((p) => (
                  <div key={p.id} className="ligne-item">
                    <span className="badge encre" style={{ fontSize: 11 }}>
                      {p.nom.split(".").pop()?.toUpperCase()}
                    </span>
                    <a href={`/api/attachments/${p.id}`} style={{ flex: 1, minWidth: 0, fontWeight: 600, overflowWrap: "anywhere" }}>
                      {p.nom}
                    </a>
                    <span className="discret">{formatSize(p.taille)}</span>
                    <button type="button" className="btn petit discret-btn" aria-label={`Retirer ${p.nom}`} onClick={() => m.remove.mutate(p.id)}>
                      <Icon name="fermer" size={16} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPT}
              className="sr-only"
              aria-label="Choisir un fichier"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) m.upload.mutate(f);
                e.target.value = "";
              }}
            />
            <button type="button" className="btn secondaire" style={{ borderStyle: "dashed" }} disabled={m.upload.isPending} onClick={() => fileInput.current?.click()}>
              <Icon name="envoi" size={18} /> {m.upload.isPending ? "Envoi…" : "Ajouter un fichier"}
            </button>
            <span className="aide">Notebooks, PDF, images, Markdown, CSV ou Python, 20 Mo au maximum.</span>
            <ErrorBox error={m.upload.error ?? m.remove.error} />

            <h2 style={{ fontSize: 18, marginTop: 8 }}>Liens</h2>
            {liens.map((l) => (
              <div key={l} className="ligne" style={{ flexWrap: "nowrap" }}>
                <Icon name="lien" size={16} />
                <a href={l} target="_blank" rel="noreferrer noopener" style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
                  {l}
                </a>
                <button type="button" className="btn petit discret-btn" aria-label={`Retirer ${l}`} onClick={() => setLiens(liens.filter((x) => x !== l))}>
                  <Icon name="fermer" size={16} />
                </button>
              </div>
            ))}
            <form
              className="ligne"
              style={{ flexWrap: "nowrap" }}
              onSubmit={(e) => {
                e.preventDefault();
                addLink();
              }}
            >
              <div className="champ" style={{ flex: 1 }}>
                <label htmlFor="lien" className="sr-only">
                  Ajouter un lien
                </label>
                <input id="lien" type="url" placeholder="https://github.com/…" value={lien} onChange={(e) => setLien(e.target.value)} />
              </div>
              <button className="btn secondaire" aria-label="Ajouter le lien" style={{ height: 48 }}>
                <Icon name="plus" />
              </button>
            </form>
          </section>

          <div className="ligne">
            <button type="button" className="btn grand" disabled={!canSubmit || m.submit.isPending} onClick={rendre}>
              {m.submit.isPending ? "Envoi…" : sub.version === 0 ? "Rendre ce devoir" : "Rendre une nouvelle version"}
            </button>
            {sub.statut === "RENDU" && !changedSinceSubmit && <span className="discret">Version {sub.version} rendue, en attente de correction par ton enseignant IA.</span>}
          </div>
          <ErrorBox error={m.submit.error ?? m.save.error} />
        </main>

        <aside>
          <section className="carte carte-pad pile" style={{ "--gap": "12px" } as React.CSSProperties}>
            <span className="surtitre">Consignes</span>
            <Markdown>{a.consignes}</Markdown>
            {a.criteres.length > 0 && (
              <>
                <span className="surtitre" style={{ marginTop: 6 }}>
                  Critères de correction · sur {a.bareme}
                </span>
                <ul className="texte-secondaire" style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6, fontSize: 15 }}>
                  {a.criteres.map((c) => (
                    <li key={c}>{c}</li>
                  ))}
                </ul>
              </>
            )}
          </section>
          {a.module.objectifs.length > 0 && (
            <section className="carte carte-pad pile" style={{ "--gap": "10px" } as React.CSSProperties}>
              <span className="surtitre">Objectifs de {a.module.code}</span>
              <ul className="texte-secondaire" style={{ margin: 0, paddingLeft: 20, display: "flex", flexDirection: "column", gap: 6, fontSize: 15 }}>
                {a.module.objectifs.map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </section>
          )}
          {sub.versions.length > 0 && (
            <section className="carte" style={{ padding: "8px 20px" }}>
              <h2 className="surtitre" style={{ margin: "12px 0 4px" }}>
                Historique
              </h2>
              <div className="liste-lignes">
                {sub.versions.map((v) => (
                  <details key={v.version} style={{ padding: "10px 0" }}>
                    <summary className="ligne entre" style={{ cursor: "pointer", listStyle: "none" }}>
                      <span>
                        Version {v.version} · {new Date(v.renduLe).toLocaleDateString("fr-FR", { day: "numeric", month: "short" })}
                      </span>
                      {v.correction ? (
                        <span className={`badge ${VERDICTS[v.correction.verdict].tone}`}>
                          {VERDICTS[v.correction.verdict].label}
                          {v.correction.note != null ? ` · ${v.correction.note}/${v.correction.bareme}` : ""}
                        </span>
                      ) : (
                        <span className="badge encre">En attente</span>
                      )}
                    </summary>
                    <div style={{ marginTop: 10, fontSize: 14 }}>
                      <Markdown>{v.contenu || "_(sans texte)_"}</Markdown>
                    </div>
                  </details>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}

function ReviewCard({ review }: { review: ReviewDTO }) {
  const v = VERDICTS[review.verdict];
  return (
    <section className="carte" style={{ overflow: "hidden" }}>
      <div className="ligne" style={{ padding: "22px 24px", "--gap": "20px", flexWrap: "nowrap", borderBottom: "1px solid var(--gris-200)" } as React.CSSProperties}>
        <Mascotte pose={v.pose} size={96} />
        <div className="pile" style={{ "--gap": "8px", flex: 1, minWidth: 0 } as React.CSSProperties}>
          <span className={`badge ${v.tone}`} style={{ alignSelf: "flex-start" }}>
            {v.label}
          </span>
          <span className="discret">
            Version {review.version} corrigée par {review.enseignant}, le {new Date(review.creeLe).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}
          </span>
        </div>
        {review.note != null && (
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            <span style={{ fontFamily: "var(--titre)", fontWeight: 700, fontSize: 48, color: "var(--encre-600)", lineHeight: 1 }}>{String(review.note).replace(".", ",")}</span>
            <span style={{ fontSize: 18, color: "var(--gris-500)", fontWeight: 700 }}>/{review.bareme}</span>
          </div>
        )}
      </div>
      <div className="pile" style={{ "--gap": "18px", padding: "22px 24px" } as React.CSSProperties}>
        <Markdown>{review.retour}</Markdown>
        {review.pointsForts.length > 0 && (
          <div className="pile" style={{ "--gap": "8px" } as React.CSSProperties}>
            <h3 className="ligne" style={{ "--gap": "8px", fontSize: 15, fontFamily: "var(--texte)", color: "var(--succes-700)" } as React.CSSProperties}>
              <Icon name="check" size={18} stroke={2.6} /> Ce qui est juste
            </h3>
            <ul style={{ margin: 0, paddingLeft: 22, display: "flex", flexDirection: "column", gap: 6 }}>
              {review.pointsForts.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}
        {review.aRetravailler.length > 0 && (
          <div className="pile" style={{ "--gap": "8px" } as React.CSSProperties}>
            <h3 className="ligne" style={{ "--gap": "8px", fontSize: 15, fontFamily: "var(--texte)", color: "var(--corail-700)" } as React.CSSProperties}>
              <Icon name="alerte" size={18} stroke={2.4} /> À retravailler
            </h3>
            <ul style={{ margin: 0, paddingLeft: 22, display: "flex", flexDirection: "column", gap: 6 }}>
              {review.aRetravailler.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}
        {review.pourAllerPlusLoin && (
          <div className="pile" style={{ "--gap": "8px" } as React.CSSProperties}>
            <h3 className="ligne" style={{ "--gap": "8px", fontSize: 15, fontFamily: "var(--texte)", color: "var(--encre-600)" } as React.CSSProperties}>
              <Icon name="LECTURE" size={18} /> Pour aller plus loin
            </h3>
            <p>{review.pourAllerPlusLoin}</p>
          </div>
        )}
      </div>
    </section>
  );
}
