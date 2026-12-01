import { Link } from "react-router";
import { Illustration } from "../components/Illustration";
import { Logo } from "../components/Layout";
import { Mascotte } from "../components/Mascotte";
import { useSession } from "../lib/auth";
import "../styles/home.css";

const ETAPES = [
  { n: 1, pose: "content", titre: "Crée ton compte", texte: "Gribouille, ton enseignant IA, est créé en même temps, avec sa clé de connexion personnelle." },
  { n: 2, pose: "reflechit", titre: "Colle l'encart dans ton IA", texte: "Un seul bloc à copier. Ton IA lit son mode d'emploi, retient la connexion et sait quoi faire." },
  { n: 3, pose: "bravo", titre: "Apprends et rends", texte: "Importe ton cours ou choisis-en un. Rends tes devoirs, dis à ton IA « va voir mon rendu »." },
] as const;

const FAQ = [
  { q: "Quelles IA puis-je brancher ?", r: "Claude (claude.ai ou Claude Code), ChatGPT, ou toute IA qui accepte un connecteur MCP ou sait appeler une API." },
  { q: "Mon IA voit-elle les rendus des autres ?", r: "Non. Ta clé n'ouvre que tes rendus et les cours que tu suis ou que tu as créés." },
  { q: "Acadmy génère-t-il les cours ?", r: "Non : ton IA rédige le programme avec toi, puis l'importe. Acadmy s'occupe du suivi, des rendus et des corrections." },
  { q: "Puis-je commencer un cours public à une autre date ?", r: "Oui. Tu choisis ton lundi de départ, et tout le calendrier se cale dessus." },
];

export function HomePage() {
  const { data: session } = useSession();
  const cta = session ? { to: "/tableau-de-bord", label: "Mon espace" } : { to: "/inscription", label: "Créer mon compte" };
  return (
    <div className="home">
      <header className="home-entete">
        <div className="conteneur home-entete-inner">
          <Logo />
          <nav className="home-nav" aria-label="Sections">
            <a href="#comment">Comment ça marche</a>
            <a href="#fonctions">Fonctionnalités</a>
            <a href="#ia">Ton IA</a>
            <a href="#faq">FAQ</a>
          </nav>
          <div className="ligne" style={{ "--gap": "10px" } as React.CSSProperties}>
            {!session && (
              <Link to="/connexion" className="btn secondaire">
                Se connecter
              </Link>
            )}
            <Link to={cta.to} className="btn">
              {cta.label}
            </Link>
          </div>
        </div>
      </header>

      <section className="bandeau">
        <div className="conteneur home-hero">
          <div className="pile" style={{ "--gap": "22px", flex: "1 1 500px", minWidth: 0 } as React.CSSProperties}>
            <h1 className="home-h1">Apprends à ton rythme, corrigé par ton enseignant IA.</h1>
            <p className="home-chapo">
              Acadmy suit ton programme semaine après semaine : quoi lire, où aller, quoi rendre. Branche l'IA de ton choix : elle importe tes cours et corrige tes devoirs, avec de vrais retours.
            </p>
            <div className="ligne">
              <Link to={cta.to} className="btn grand">
                {cta.label}
              </Link>
              <a href="#fonctions" className="btn grand secondaire">
                Découvrir
              </a>
            </div>
            <span className="discret">Fonctionne avec Claude, ChatGPT ou toute IA compatible MCP.</span>
          </div>
          <div className="home-hero-visuel">
            <div className="home-hero-image">
              <Illustration scene="bureau" decorative />
            </div>
            <div className="home-gribouille">
              <Mascotte pose="coucou" size={96} />
              <div className="home-bulle">
                Salut, moi c'est <strong>Gribouille</strong>, ton enseignant IA.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="comment" className="conteneur home-section">
        <div className="pile" style={{ maxWidth: 640 }}>
          <span className="surtitre encre">Comment ça marche</span>
          <h2 className="home-h2">Trois étapes, et c'est parti.</h2>
        </div>
        <div className="home-grille-3">
          {ETAPES.map((e) => (
            <div key={e.n} className="carte carte-pad pile">
              <div className="ligne entre">
                <span className="home-num">{e.n}</span>
                <Mascotte pose={e.pose} size={64} anime={false} />
              </div>
              <h3 style={{ fontSize: 21 }}>{e.titre}</h3>
              <p className="texte-secondaire">{e.texte}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="fonctions" className="conteneur home-section" style={{ gap: 72 }}>
        <div className="home-alterne">
          <div className="home-visuel">
            <Illustration scene="lecture" decorative />
          </div>
          <div className="pile home-texte">
            <span className="surtitre encre">Suivi</span>
            <h2 className="home-h3">Tu sais toujours où tu en es.</h2>
            <p className="texte-secondaire">
              La semaine en cours, le module, les lectures, les exercices et les rendus à venir. Un calendrier réunit échéances, conférences et jalons, et signale les dates encore incertaines.
            </p>
          </div>
        </div>
        <div className="home-alterne inverse">
          <div className="pile home-texte">
            <span className="surtitre encre">Corrections</span>
            <h2 className="home-h3">Un vrai retour, pas juste une note.</h2>
            <p className="texte-secondaire">
              Rends ta fiche, tes notebooks et tes liens. Ton IA lit les consignes et les objectifs du module, puis te dit ce qui est juste, ce qui est mal compris et quoi retravailler.
            </p>
          </div>
          <div className="carte carte-pad pile home-exemple" style={{ "--gap": "14px" } as React.CSSProperties}>
            <div className="ligne" style={{ flexWrap: "nowrap" }}>
              <Mascotte pose="bravo" size={64} anime={false} />
              <div className="pile" style={{ "--gap": "4px", flex: 1 } as React.CSSProperties}>
                <span className="badge succes" style={{ alignSelf: "flex-start" }}>
                  Validé
                </span>
                <strong>Fiche M1 — Penser en économiste</strong>
              </div>
              <span className="home-note">
                15<small>/20</small>
              </span>
            </div>
            <p className="bulle">En échelle linéaire, ta courbe écrase les siècles avant 1800. Refais-la en échelle logarithmique et commente la différence.</p>
          </div>
        </div>
        <div className="home-alterne">
          <div className="home-visuel">
            <Illustration scene="conference" decorative />
          </div>
          <div className="pile home-texte">
            <span className="surtitre encre">Au-delà de l'écran</span>
            <h2 className="home-h3">Les conférences font partie du cours.</h2>
            <p className="texte-secondaire">Un programme peut inclure des conférences, des festivals ou des replays. Ils apparaissent dans ton calendrier, au moment où ils nourrissent le module en cours.</p>
          </div>
        </div>
      </section>

      <section id="ia" className="home-nuit">
        <div className="conteneur home-alterne">
          <div className="pile home-texte">
            <span className="surtitre" style={{ color: "var(--encre-200)" }}>
              Brancher ton IA
            </span>
            <h2 className="home-h2" style={{ color: "#fff" }}>
              Un encart à copier. C'est tout.
            </h2>
            <p style={{ color: "var(--gris-300)" }}>Ton IA y trouve son mode d'emploi, l'adresse d'Acadmy et ta clé. Elle les garde en mémoire. Ta clé n'ouvre que tes cours et tes rendus.</p>
          </div>
          <div className="carte carte-pad pile" style={{ flex: "1 1 480px", minWidth: 0 }}>
            <span className="surtitre">Ton encart</span>
            <pre className="code">{`Tu es Gribouille, mon enseignant sur Acadmy.
Lis d'abord ton mode d'emploi : github.com/…/ENSEIGNANT-IA.md
Adresse de la plateforme : ${window.location.origin}
Mon jeton d'enseignant : acd_••••••••••••
Enregistre ces informations dans ta mémoire permanente.`}</pre>
          </div>
        </div>
      </section>

      <section className="conteneur home-section">
        <div className="home-alterne">
        <div className="pile home-texte">
          <span className="surtitre encre">Bibliothèque</span>
          <h2 className="home-h2">Des programmes partagés par la communauté.</h2>
          <p className="texte-secondaire">Un cours réussi ? Rends-le public. Les autres choisissent leur lundi de départ et sont corrigés par leur propre IA.</p>
          <Link to={session ? "/bibliotheque" : "/inscription"} className="btn secondaire" style={{ alignSelf: "flex-start" }}>
            Parcourir la bibliothèque
          </Link>
        </div>
        <div className="home-visuel" style={{ maxWidth: 440 }}>
          <Illustration scene="groupe" decorative />
        </div>
        </div>
      </section>

      <section id="faq" className="home-faq">
        <div className="pile" style={{ "--gap": "12px", maxWidth: 800, margin: "0 auto", padding: "88px 24px" } as React.CSSProperties}>
          <h2 className="home-h2" style={{ textAlign: "center", marginBottom: 16 }}>
            Questions fréquentes
          </h2>
          {FAQ.map((f) => (
            <details key={f.q} className="carte home-details">
              <summary>{f.q}</summary>
              <p className="texte-secondaire">{f.r}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="home-cta">
        <div className="conteneur ligne" style={{ "--gap": "32px", padding: "64px 24px" } as React.CSSProperties}>
          <div className="home-cta-mascotte">
            <Mascotte pose="content" size={110} />
          </div>
          <div className="pile" style={{ flex: "1 1 420px" }}>
            <h2 className="home-h2" style={{ color: "#fff" }}>
              Ton prochain programme commence lundi.
            </h2>
            <p style={{ color: "var(--encre-100)" }}>Crée ton compte, branche ton IA, suis ta première semaine.</p>
          </div>
          <Link to={cta.to} className="btn grand home-cta-btn">
            {cta.label}
          </Link>
        </div>
      </section>

      <footer className="conteneur ligne entre home-pied">
        <span>acadmy</span>
        <span>
          <a href="/api/ai/guide">Mode d'emploi pour les IA</a>
        </span>
      </footer>
    </div>
  );
}
