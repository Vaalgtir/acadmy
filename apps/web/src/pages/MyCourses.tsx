import { useRef } from "react";
import { Link } from "react-router";
import { Icon } from "../components/Icon";
import { Mascotte } from "../components/Mascotte";
import { Empty, ErrorBox, Loading, useToast } from "../components/ui";
import { useAiTeacher, useCourseMutations, useMyCourses } from "../lib/queries";
import { CourseCard } from "./Library";

export function MyCoursesPage() {
  const { data, isPending, error } = useMyCourses();
  const teacher = useAiTeacher();
  const { importFile, visibility } = useCourseMutations();
  const [toast, setToast] = useToast();
  const input = useRef<HTMLInputElement>(null);
  const nom = teacher.data?.nom ?? "Gribouille";
  if (isPending) return <Loading />;
  if (!data) return <ErrorBox error={error} />;

  return (
    <div className="conteneur page">
      {toast}
      <div className="ligne entre">
        <h1 style={{ fontSize: 34 }}>Mes cours</h1>
        <div className="ligne">
          <input
            ref={input}
            type="file"
            accept=".yaml,.yml,.json"
            className="sr-only"
            aria-label="Choisir un fichier de cours"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (!f) return;
              importFile.mutate(await f.text(), { onSuccess: (r) => setToast(`« ${r.titre} » ${r.cree ? "importé" : `mis à jour (version ${r.version})`}.`) });
            }}
          />
          <button type="button" className="btn secondaire" disabled={importFile.isPending} onClick={() => input.current?.click()}>
            <Icon name="envoi" size={18} /> {importFile.isPending ? "Import…" : "Importer un fichier de cours"}
          </button>
          <Link to="/bibliotheque" className="btn">
            Parcourir la bibliothèque
          </Link>
        </div>
      </div>
      <ErrorBox error={importFile.error ?? visibility.error} />

      <section className="carte carte-pad ligne" style={{ "--gap": "18px", flexWrap: "nowrap", background: "var(--encre-50)", borderColor: "var(--encre-100)" } as React.CSSProperties}>
        <Mascotte pose="reflechit" size={64} />
        <p className="texte-secondaire">
          Le plus simple : demande à {nom} de rédiger ton programme avec toi, puis dis-lui « importe ce cours dans Acadmy ». Il connaît le format. Tu peux aussi importer un fichier YAML ou JSON (voir{" "}
          <a href="/api/ai/guide">le mode d'emploi</a>).
        </p>
      </section>

      {data.length === 0 ? (
        <div className="carte">
          <Empty title="Aucun cours pour l'instant" />
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))", gap: 24 }}>
          {data.map((c) => (
            <CourseCard key={c.slug} c={c}>
              <div className="ligne">
                <Link to={c.inscription ? "/tableau-de-bord" : `/cours/${c.slug}`} className="btn">
                  {c.inscription ? "Continuer" : "Commencer"}
                </Link>
                <Link to={`/cours/${c.slug}`} className="btn secondaire">
                  Programme
                </Link>
                {c.estAuteur && (
                  <button
                    type="button"
                    className="btn discret-btn"
                    onClick={() => {
                      const pub = c.visibilite !== "PUBLIC";
                      if (pub && !confirm(`Rendre « ${c.titre} » public ? Il apparaîtra dans la bibliothèque, avec ton prénom comme auteur.`)) return;
                      visibility.mutate({ slug: c.slug, visibilite: pub ? "PUBLIC" : "PRIVATE" }, { onSuccess: () => setToast(pub ? "Ton cours est dans la bibliothèque." : "Ton cours est redevenu privé.") });
                    }}
                  >
                    <Icon name={c.visibilite === "PUBLIC" ? "globe" : "cadenas"} size={16} />
                    {c.visibilite === "PUBLIC" ? "Public" : "Privé"}
                  </button>
                )}
              </div>
            </CourseCard>
          ))}
        </div>
      )}
    </div>
  );
}
