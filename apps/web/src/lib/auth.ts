import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({ baseURL: window.location.origin, basePath: "/api/auth" });
export const { useSession, signIn, signUp, signOut } = authClient;

/** Messages d'erreur de Better Auth, traduits pour l'utilisateur. */
export function authErrorMessage(code: string | undefined, fallback?: string) {
  switch (code) {
    case "INVALID_EMAIL_OR_PASSWORD":
      return "E-mail ou mot de passe incorrect.";
    case "USER_ALREADY_EXISTS":
    case "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL":
      return "Un compte existe déjà avec cet e-mail.";
    case "PASSWORD_TOO_SHORT":
      return "Le mot de passe doit faire au moins 10 caractères.";
    case "INVALID_EMAIL":
      return "Cette adresse e-mail n'est pas valide.";
    case "EMAIL_PASSWORD_SIGN_UP_DISABLED":
      return "Les inscriptions sont fermées pour le moment.";
    default:
      return fallback ?? "Une erreur est survenue, réessaie dans un instant.";
  }
}
