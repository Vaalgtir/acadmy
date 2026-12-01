import { useState } from "react";
import { ConnectGuide, Encart } from "../components/Encart";
import { Icon } from "../components/Icon";
import { Mascotte } from "../components/Mascotte";
import { ErrorBox, Loading, useToast } from "../components/ui";
import { useAiTeacher, useTokenMutations } from "../lib/queries";

const dateTime = (iso: string) => new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export function AiTeacherPage() {
  const { data, isPending, error } = useAiTeacher();
  const { issue, revoke, rename } = useTokenMutations();
  const [toast, setToast] = useToast();
  const [editing, setEditing] = useState(false);
  if (isPending) return <Loading />;
  if (!data) return <ErrorBox error={error} />;
  const connected = !!data.jeton?.derniereUtilisation;
  const fresh = issue.data;

  return (
    <div className="conteneur page">
      {toast}
      <section className="ligne" style={{ "--gap": "20px", flexWrap: "nowrap" } as React.CSSProperties}>
        <Mascotte pose={connected ? "content" : "reflechit"} size={96} />
        <div className="pile" style={{ "--gap": "6px" } as React.CSSProperties}>
          <span className="surtitre encre">Mon enseignant IA</span>
          {editing ? (
            <form
              className="ligne"
              onSubmit={(e) => {
                e.preventDefault();
                const nom = String(new FormData(e.currentTarget).get("nom")).trim();
                if (nom) rename.mutate(nom, { onSuccess: () => setEditing(false) });
              }}
            >
              <div className="champ">
                <label htmlFor="nom" className="sr-only">
                  Nom de ton enseignant IA
                </label>
                <input id="nom" name="nom" defaultValue={data.nom} maxLength={40} autoFocus />
              </div>
              <button className="btn">Enregistrer</button>
              <button type="button" className="btn discret-btn" onClick={() => setEditing(false)}>
                Annuler
              </button>
            </form>
          ) : (
            <div className="ligne">
              <h1 style={{ fontSize: 36 }}>{data.nom}</h1>
              <button type="button" className="btn petit discret-btn" onClick={() => setEditing(true)}>
                Renommer
              </button>
            </div>
          )}
          <span className="ligne discret" style={{ "--gap": "8px" } as React.CSSProperties}>
            <span className={`point ${connected ? "vert" : ""}`} />
            {connected ? `Connecté · dernière activité le ${dateTime(data.jeton!.derniereUtilisation!)}` : data.jeton ? "Jeton créé, en attente de la première connexion de ton IA" : "Pas encore de jeton"}
          </span>
        </div>
      </section>

      <div className="grille-principale">
        <div className="col-principale">
          <section className="carte carte-pad pile" style={{ "--gap": "16px" } as React.CSSProperties}>
            <h2 className="titre-section">Ton encart de connexion</h2>
            {fresh ? (
              <>
                <Encart texte={fresh.encart} />
                <p className="aide">Affiché une seule fois : colle-le maintenant dans ton IA. L'ancien jeton ne fonctionne plus.</p>
              </>
            ) : (
              <>
                <div className="ligne entre" style={{ background: "var(--gris-50)", borderRadius: 10, padding: "12px 14px" }}>
                  <span style={{ fontFamily: "var(--mono)" }}>{data.jeton ? `${data.jeton.prefixe}••••••••••••••••` : "Aucun jeton actif"}</span>
                  {data.jeton && <span className="discret">créé le {dateTime(data.jeton.creeLe)}</span>}
                </div>
                <p className="texte-secondaire">Pour des raisons de sécurité, le jeton n'est montré qu'à sa création. Pour brancher une nouvelle IA, génère un nouvel encart : l'ancien jeton sera révoqué.</p>
              </>
            )}
            <div className="ligne">
              <button type="button" className="btn" disabled={issue.isPending} onClick={() => issue.mutate()}>
                Générer un nouvel encart
              </button>
              {data.jeton && (
                <button
                  type="button"
                  className="btn danger"
                  onClick={() => {
                    if (confirm(`Révoquer le jeton ? ${data.nom} ne pourra plus se connecter tant que tu n'en génères pas un nouveau.`)) {
                      issue.reset();
                      revoke.mutate(undefined, { onSuccess: () => setToast("Jeton révoqué") });
                    }
                  }}
                >
                  Révoquer
                </button>
              )}
            </div>
            <ErrorBox error={issue.error ?? revoke.error ?? rename.error} />
          </section>

          <section className="carte carte-pad pile" style={{ "--gap": "16px" } as React.CSSProperties}>
            <h2 className="titre-section">Brancher ton IA</h2>
            <ConnectGuide urls={data.urls} jeton={fresh?.jeton ?? null} />
            <p className="aide">
              Le mode d'emploi lu par ton IA : <a href={data.urls.guide}>{data.urls.guide}</a>
            </p>
          </section>
        </div>

        <aside>
          <section className="carte carte-pad pile" style={{ "--gap": "10px" } as React.CSSProperties}>
            <h2 style={{ fontSize: 18 }}>Ce que {data.nom} peut faire</h2>
            {["Importer et mettre à jour tes cours", "Lire tes rendus et leurs fichiers", "Corriger : note, verdict et retours", "Rendre un cours public si tu le lui demandes"].map((t) => (
              <span key={t} className="ligne" style={{ "--gap": "10px", flexWrap: "nowrap", alignItems: "flex-start" } as React.CSSProperties}>
                <span style={{ color: "var(--succes-700)", marginTop: 2 }}>
                  <Icon name="check" size={18} stroke={2.6} />
                </span>
                {t}
              </span>
            ))}
            <span className="ligne texte-secondaire" style={{ "--gap": "10px", flexWrap: "nowrap", alignItems: "flex-start" } as React.CSSProperties}>
              <span style={{ color: "#b3261e", marginTop: 2 }}>
                <Icon name="fermer" size={18} stroke={2.6} />
              </span>
              Voir les données des autres utilisateurs ou ton mot de passe
            </span>
          </section>

          <section className="carte carte-pad">
            <h2 style={{ fontSize: 18, marginBottom: 6 }}>Activité récente</h2>
            {data.activite.length === 0 ? (
              <p className="discret">Rien pour l'instant. Dès que {data.nom} importera un cours ou corrigera un rendu, ce sera noté ici.</p>
            ) : (
              <div className="liste-lignes">
                {data.activite.map((a) => (
                  <div key={a.creeLe + a.resume} className="ligne-item" style={{ alignItems: "flex-start" }}>
                    <div className="pile" style={{ "--gap": "2px" } as React.CSSProperties}>
                      <span style={{ fontSize: 15 }}>{a.resume}</span>
                      <span className="discret">{dateTime(a.creeLe)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
