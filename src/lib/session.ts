/**
 * Comptes et sessions.
 *
 * Le cookie `vela_session` contient un jeton opaque : la base ne stocke que son
 * empreinte SHA-256, donc une fuite de la table `sessions` ne permet pas de
 * rejouer une session. Il est persistant (30 jours) pour éviter de se
 * reconnecter à chaque visite.
 */
export const SESSION_COOKIE = "vela_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30;
