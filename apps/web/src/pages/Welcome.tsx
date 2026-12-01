import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { ConnectGuide, Encart } from "../components/Encart";
import { Mascotte } from "../components/Mascotte";
import { ErrorBox, Loading } from "../components/ui";
import { useSession } from "../lib/auth";
import { useAiTeacher, useTokenMutations } from "../lib/queries";

/** Juste après l'inscription : le jeton est généré et montré une seule fois, dans l'encart. */
export function WelcomePage() {
  const { data: session } = useSession();
  const teacher = useAiTeacher();
  const { issue } = useTokenMutations();
  const asked = useRef(false);

  useEffect(() => {
    if (teacher.data && !teacher.data.jeton && !asked.current) {
      asked.current = true;
      issue.mutate();
    }
  }, [teacher.data, issue]);

  if (teacher.isPending) return <Loading />;
  const nom = teacher.data?.nom ?? "Gribouille";
  const fresh = issue.data;

  return (
    <div className="conteneur page" style={{ maxWidth: 860 }}>
      <section className="ligne" style={{ "--gap": "24px", flexWrap: "nowrap", alignItems: "center" } as React.CSSProperties}>
        <Mascotte pose="coucou" size={120} />
        <div className="pile" style={{ "--gap": "8px" } as React.CSSProperties}>
          <span className="badge succes" style={{ alignSelf: "flex-start" }}>
            Compte créé
          </span>
          <h1 style={{ fontSize: "clamp(28px, 4vw, 38px)" }}>
            Bienvenue{session ? `, ${session.user.name}` : ""}. {nom} est prêt.
          </h1>
          <p className="texte-secondaire">{nom} est ton enseignant IA. Il ne reste qu'à le brancher sur l'IA de ton choix.</p>
        </div>
      </section>

      <section className="carte carte-pad pile" style={{ "--gap": "18px" } as React.CSSProperties}>
        <h2 className="titre-section">1. Copie ton encart</h2>
        {fresh ? (
          <>
            <Encart texte={fresh.encart} />
            <p className="badge corail" style={{ whiteSpace: "normal", alignSelf: "flex-start" }}>
              Ce jeton n'est affiché qu'une fois. Perdu ? Génère un nouvel encart depuis « Mon enseignant IA ».
            </p>
          </>
        ) : issue.isPending ? (
          <Loading />
        ) : (
          <div className="pile">
            <p className="texte-secondaire">Ton encart a déjà été généré. Pour en obtenir un nouveau (l'ancien jeton sera révoqué) :</p>
            <button type="button" className="btn secondaire" style={{ alignSelf: "flex-start" }} onClick={() => issue.mutate()}>
              Générer un nouvel encart
            </button>
          </div>
        )}
        <ErrorBox error={issue.error} />
      </section>

      {teacher.data && (
        <section className="carte carte-pad pile" style={{ "--gap": "18px" } as React.CSSProperties}>
          <h2 className="titre-section">2. Branche ton IA</h2>
          <ConnectGuide urls={teacher.data.urls} jeton={fresh?.jeton ?? null} />
        </section>
      )}

      <section className="carte carte-pad pile" style={{ "--gap": "12px" } as React.CSSProperties}>
        <h2 className="titre-section">3. Trouve ton premier cours</h2>
        <p className="texte-secondaire">Demande à ton IA de rédiger un programme et de l'importer, ou choisis un cours dans la bibliothèque.</p>
        <div className="ligne">
          <Link to="/tableau-de-bord" className="btn">
            Aller à mon espace
          </Link>
          <Link to="/bibliotheque" className="btn secondaire">
            Parcourir la bibliothèque
          </Link>
        </div>
      </section>
    </div>
  );
}
