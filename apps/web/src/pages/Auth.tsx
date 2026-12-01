import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router";
import { Logo } from "../components/Layout";
import { Mascotte } from "../components/Mascotte";
import { authErrorMessage, signIn, signUp, useSession } from "../lib/auth";

function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <div style={{ minHeight: "100vh", display: "flex", flexDirection: "column", background: "var(--gris-50)" }}>
      <header className="entete">
        <div className="conteneur entete-inner">
          <Logo />
        </div>
      </header>
      <main style={{ flex: 1, display: "flex", justifyContent: "center", alignItems: "flex-start", padding: "48px 18px" }}>
        <div className="carte" style={{ width: "100%", maxWidth: 440, padding: "32px 28px", display: "flex", flexDirection: "column", gap: 22 }}>
          <div className="ligne" style={{ flexWrap: "nowrap", alignItems: "flex-start" }}>
            <div className="pile" style={{ "--gap": "6px", flex: 1 } as React.CSSProperties}>
              <h1 style={{ fontSize: 30 }}>{title}</h1>
              <p className="texte-secondaire">{subtitle}</p>
            </div>
            <Mascotte pose="coucou" size={72} />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { data: session } = useSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const retour = params.get("retour")?.startsWith("/") ? params.get("retour")! : "/tableau-de-bord";
  if (session) return <Navigate to={retour} replace />;

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    const { error: err } = await signIn.email({ email: String(form.get("email")), password: String(form.get("password")) });
    setPending(false);
    if (err) setError(authErrorMessage(err.code, err.message));
    else navigate(retour, { replace: true });
  };

  return (
    <AuthShell title="Bon retour" subtitle="Connecte-toi pour retrouver ta semaine.">
      <form className="pile" style={{ "--gap": "16px" } as React.CSSProperties} onSubmit={onSubmit}>
        <div className="champ">
          <label htmlFor="email">Adresse e-mail</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="champ">
          <label htmlFor="password">Mot de passe</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required />
        </div>
        {error && (
          <p className="erreur" role="alert">
            {error}
          </p>
        )}
        <button className="btn plein grand" disabled={pending}>
          {pending ? "Connexion…" : "Se connecter"}
        </button>
      </form>
      <p className="discret" style={{ textAlign: "center" }}>
        Pas encore de compte ? <Link to="/inscription">Créer mon compte</Link>
      </p>
    </AuthShell>
  );
}

export function SignupPage() {
  const { data: session } = useSession();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (session && !pending) return <Navigate to="/tableau-de-bord" replace />;

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setPending(true);
    setError(null);
    const { error: err } = await signUp.email({ name: String(form.get("name")).trim(), email: String(form.get("email")), password: String(form.get("password")) });
    if (err) {
      setPending(false);
      setError(authErrorMessage(err.code, err.message));
    } else navigate("/bienvenue", { replace: true });
  };

  return (
    <AuthShell title="Crée ton compte" subtitle="Ton enseignant IA sera créé en même temps, avec sa clé de connexion.">
      <form className="pile" style={{ "--gap": "16px" } as React.CSSProperties} onSubmit={onSubmit}>
        <div className="champ">
          <label htmlFor="name">Prénom ou pseudo</label>
          <input id="name" name="name" autoComplete="given-name" required maxLength={60} />
          <span className="aide">Affiché comme auteur si tu publies un cours.</span>
        </div>
        <div className="champ">
          <label htmlFor="email">Adresse e-mail</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="champ">
          <label htmlFor="password">Mot de passe</label>
          <input id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
          <span className="aide">10 caractères minimum.</span>
        </div>
        {error && (
          <p className="erreur" role="alert">
            {error}
          </p>
        )}
        <button className="btn plein grand" disabled={pending}>
          {pending ? "Création…" : "Créer mon compte"}
        </button>
        <p className="aide" style={{ textAlign: "center" }}>
          Ton IA n'aura accès qu'à tes cours et à tes rendus, jamais à ceux des autres.
        </p>
      </form>
      <p className="discret" style={{ textAlign: "center" }}>
        Déjà un compte ? <Link to="/connexion">Se connecter</Link>
      </p>
    </AuthShell>
  );
}
