/**
 * Accès partagé : un seul mot de passe ouvre l'espace de travail commun.
 * Le cookie `vela_gate` mémorise cet accès, et `vela_profile` le profil actif
 * (l'identité utilisée pour les tâches, les commentaires, etc.).
 */
export const GATE_COOKIE = "vela_gate";
export const PROFILE_COOKIE = "vela_profile";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 30;
